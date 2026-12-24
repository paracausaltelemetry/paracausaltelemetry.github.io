# Kubernetes audit logs

Visual reference for Kubernetes on cases: how a request reaches the API server and gets audited, audit levels and stages, reading an audit event, where EKS, AKS and GKE keep the logs, the attacks that show up (exec, privileged pods, secrets, cluster-admin bindings, stolen service account tokens), and containment. Clusters, namespaces and names below are placeholders.

## The mental model

Everything in a cluster goes through the **API server**: `kubectl`, CI pipelines, controllers and pods using their service account. Each request is **authenticated**, **authorised** by RBAC, checked by **admission** controllers, then stored in **etcd**. The audit policy decides what gets logged for each request. What runs **inside** a container (a shell after `exec`, a miner) isn't in the audit log; that needs a runtime sensor or EDR on the nodes.

```layers
Clients :: kubectl and CI[user]{laptop}, A pod's own account[compute]{server}, Stolen token[external]{alert}
Control plane :: API server[app]{app}, Sign-in and RBAC[security]{lock}, Admission[security]{shield}
State and logs :: etcd[data]{db}, Audit log[data]{log}
Nodes :: Kubelet and containers[compute]{server}, Sensor or EDR[security]{sensor}
kubectl and CI -> API server
A pod's own account -> API server
Stolen token -> API server
API server -> Sign-in and RBAC
Sign-in and RBAC -> Admission
Admission -> etcd
API server -> Audit log
etcd -> Kubelet and containers: pods to run
Kubelet and containers -> Sensor or EDR
```

```terms
API server :: The front door for every read and change. Its audit log is the record of who did what in the cluster.
RBAC :: Roles (namespaced) and ClusterRoles grant verbs on resources; RoleBindings and ClusterRoleBindings give them to users, groups or service accounts.
Service account :: An identity for pods. Its token is mounted in the pod at `/var/run/secrets/kubernetes.io/serviceaccount/token` unless turned off.
Audit policy :: Rules choosing the level for each kind of request. Managed clusters set their own.
Audit levels :: `None`, `Metadata` (who, what, when), `Request` (plus the request body), `RequestResponse` (plus the response).
Stages :: `RequestReceived`, `ResponseStarted` (long-running requests like exec and watch), `ResponseComplete`, `Panic`.
Subresource :: An action on a resource: `pods/exec`, `pods/attach`, `pods/portforward`, `pods/log`, `serviceaccounts/token`.
Admission controller :: Checks or changes objects before they're stored. Pod Security Admission blocks privileged pods by namespace label.
```

## Reading an audit event

```record
title: Somebody opens a shell in a pod with a stolen token. An audit event, shortened.
{
  "level": "Metadata",
  "stage": "ResponseStarted",
  "requestURI": "/api/v1/namespaces/payments/pods/api-7d9f/exec?[[command=sh]]&stdin=true&tty=true",
  "verb": "[[get]]",
  "user": { "username": "[[system:serviceaccount:payments:ci-deploy]]" },
  "sourceIPs": [ "[[203.0.113.50]]" ],
  "userAgent": "[[kubectl/v1.34.1 (linux/amd64)]]",
  "objectRef": {
    "resource": "pods", "subresource": "[[exec]]",
    "namespace": "payments", "name": "api-7d9f"
  },
  "responseStatus": { "code": [[101]] },
  "annotations": { "authorization.k8s.io/decision": "[[allow]]" }
}
---
Command :: The first command is in the address. What's typed in the shell afterwards isn't logged anywhere here.
Verb :: Not a mistake. kubectl 1.31 and later opens a shell with a web request that reads, so it's logged as `get`. Older ones are logged as `create`.
Who :: A service account made for a build pipeline, which has no reason to open a shell.
Address :: Outside the cluster. A pod's own account should only be used from inside it.
Client :: kubectl. Pipelines and pods normally use a library.
Action :: `exec` is a shell or a command in a running container.
Code :: 101 means the connection was switched to a live session: the shell opened.
Decision :: RBAC allowed it. The `reason` beside it names the binding that did.
```

| Field | Holds |
| --- | --- |
| `verb` | `get`, `list`, `watch`, `create`, `update`, `patch`, `delete` |
| `user.username`, `user.groups` | Who: a person (`jsmith@example.com`), a service account (`system:serviceaccount:<ns>:<name>`) or `system:anonymous` |
| `impersonatedUser` | Set when the caller used impersonation (`--as`) |
| `sourceIPs`, `userAgent` | Where from, and which client (`kubectl/v1.31`, a Python client, `curl`) |
| `objectRef.resource`, `.subresource`, `.namespace`, `.name` | What was touched |
| `responseStatus.code` | `200`, `201`, `101` (a live session opened), `403` (RBAC said no), `401` |
| `annotations."authorization.k8s.io/decision"`, `."authorization.k8s.io/reason"` | Allow or forbid, and which binding allowed it |
| `requestObject` | The body, at `Request` level and above: the pod spec, the binding |

**Read:** a service account used from an IP outside the cluster's pod and node ranges usually means its token was stolen.

### Why exec has two verbs

| Client | How it asks | Verb in the audit log |
| --- | --- | --- |
| kubectl 1.30 and older | `POST`, upgraded to SPDY | `create` |
| kubectl 1.31 and later | `GET`, upgraded to a WebSocket | `get` |

**Watch for:** plenty of published rules look for `create` only and miss every modern shell. The same goes for `pods/attach` and `pods/portforward`. Before Kubernetes 1.35, the read-only `get` permission on `pods/exec` was also enough to open a shell. Now the caller needs `create`, whichever way they ask.

## Where the logs are

| Platform | Turn on | Find it |
| --- | --- | --- |
| Amazon EKS | Control plane logging: `audit` (off by default) | CloudWatch Logs `/aws/eks/<cluster>/cluster`, streams `kube-apiserver-audit-*` |
| Azure AKS | Diagnostic setting: `kube-audit`, or `kube-audit-admin` (cheaper, but leaves out every `get` and `list`) | Log Analytics `AKSAudit` / `AKSAuditAdmin` (resource-specific), or `AzureDiagnostics` |
| Google GKE | Admin Activity audit logs on by default; Data Access for reads | Cloud Logging, `resource.type="k8s_cluster"`, `protoPayload.methodName` starting `io.k8s.core.v1.pods.exec` |
| Self-managed | `--audit-policy-file` and `--audit-log-path` on the API server | The log file, or a webhook backend to your SIEM |

**Watch for:** with only `kube-audit-admin` turned on, AKS keeps no record of secrets being read, or of a shell opened by a modern kubectl.

## Attacks you'll see

```flow
Stolen token[external]{key} --> Look around[app]{radar} --> A shell[compute]{server} --> The node[security]{alert} --> Way back in[mgmt]{function}
```

| Attack | In the audit log |
| --- | --- |
| Shell in a container | `get` or `create` on `pods/exec`, often from a new IP or user agent |
| Reading secrets | `get` or `list` on `secrets`, especially cluster-wide or by a service account that never did before |
| Privileged pod to escape | `create` on `pods` with `privileged: true`, `hostPID`, `hostNetwork` or a `hostPath` mount of `/` in `requestObject` |
| Granting cluster-admin | `create` on `clusterrolebindings` with `roleRef.name: cluster-admin` |
| Persistence | New `daemonsets`, `cronjobs` or mutating admission webhooks; new service account tokens (`serviceaccounts/token`) |
| Anonymous access | Any allowed request from `system:anonymous` |
| Probing | Many `403` responses from one user or IP: someone testing what a token can do |
| Cryptomining | New deployments or jobs with unknown images, often in `kube-system` or a new namespace |

**Watch for:** `kubectl auth can-i --list` and similar enumeration from a pod's own service account, and calls to the kubelet API (port 10250) on nodes, which bypass the API server's audit log.

## Containment

```text
kubectl get pods -A -o wide
kubectl get events -A --sort-by=.lastTimestamp
kubectl get clusterrolebindings -o wide | grep cluster-admin
kubectl auth can-i --list --as=system:serviceaccount:payments:api
kubectl label pod web-7d9f quarantine=true --overwrite
kubectl cordon node-a1
kubectl delete clusterrolebinding suspicious-binding
```

| Goal | How |
| --- | --- |
| Isolate a pod and keep it for evidence | A NetworkPolicy that denies all traffic for the label `quarantine=true`, then label the pod. It only works if the cluster's network plugin enforces policies. Don't delete the pod yet |
| Stop new work landing on a node | `kubectl cordon`; drain later, after evidence is taken |
| Take evidence | Node disk snapshot (cloud), container filesystem export, `kubectl logs`, the pod spec (`-o yaml`) |
| Cut a stolen service account token | Delete and recreate the service account (bound tokens die with it), or delete the old token secret |
| Remove persistence | Delete bindings, DaemonSets, CronJobs and webhooks the attacker created |
| Cut a person's access | Remove them from the cloud IAM mapping (EKS access entries, AKS Entra groups, GKE IAM), then rotate cluster credentials if needed |

## Queries

### exec into pods (Sentinel, AKS)

```kql
AKSAudit
| where TimeGenerated > ago(7d)
| where Verb in ("get", "create")
| where tostring(ObjectRef.subresource) in ("exec", "attach")
| project TimeGenerated, Who = tostring(User.username),
    Namespace = tostring(ObjectRef.namespace), Pod = tostring(ObjectRef.name),
    SourceIps, UserAgent
```

**Read:** use `AKSAudit` here, not `AKSAuditAdmin`, or the `get` half is missing.

### cluster-admin granted (Sentinel, AKS)

```kql
AKSAuditAdmin
| where TimeGenerated > ago(30d)
| where Verb == "create"
| where tostring(ObjectRef.resource) == "clusterrolebindings"
| where tostring(RequestObject.roleRef.name) == "cluster-admin"
| project TimeGenerated, Who = tostring(User.username),
    Binding = tostring(ObjectRef.name), Subjects = RequestObject.subjects
```

### exec into pods (Splunk)

```spl
index=k8s_audit verb IN (get, create) objectRef.subresource IN (exec, attach)
| table _time, user.username, objectRef.namespace, objectRef.name, sourceIPs{}, userAgent
```

### Secrets read by service accounts (Elastic)

```esql
FROM logs-kubernetes.audit_logs-*
| WHERE @timestamp > NOW() - 7 days
  AND kubernetes.audit.objectRef.resource == "secrets"
  AND kubernetes.audit.verb IN ("get", "list")
  AND kubernetes.audit.user.username LIKE "system:serviceaccount:*"
| STATS reads = COUNT(*) BY kubernetes.audit.user.username, kubernetes.audit.objectRef.namespace
| SORT reads DESC
```

### exec into pods (EKS, CloudWatch Logs Insights)

```text
fields @timestamp, user.username, objectRef.namespace, objectRef.name, sourceIPs.0, userAgent
| filter @logStream like /kube-apiserver-audit/
| filter verb in ["get", "create"] and objectRef.subresource in ["exec", "attach"]
| sort @timestamp desc
```

### exec into pods (GKE, Cloud Logging)

```text
resource.type="k8s_cluster"
protoPayload.methodName:"io.k8s.core.v1.pods.exec."
```

**Tune:** controllers and operators make thousands of normal calls. Filter out `system:` users you trust (by name, not with a blanket `system:*`) before you look for the unusual ones.
