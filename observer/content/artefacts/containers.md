# Containers

reviewed: 2026-12-24

## kubernetes-secrets-objects
also: Kubernetes Secrets, K8s Secrets, Secret object, sealed secrets, stringData
attack: T1552.007, T1613
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: attack-kubernetes-secrets-theft, service-etcd, artefact-container-mounted-secrets-and-environment-values, artefact-kubernetes-service-account-tokens
source: Kubernetes, Secrets | https://kubernetes.io/docs/concepts/configuration/secret/
source: Kubernetes, good practice for Secrets | https://kubernetes.io/docs/concepts/security/secrets-good-practices/
source: Kubernetes, encrypting what is stored | https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/

A Secret is where Kubernetes keeps a password, a key or a certificate until an application needs it. It is an object like any other, with a name and a few values.

The name promises more than it gives. The values are only written in another way, and they are stored without encryption unless you set that up. Whoever may list Secrets has them all.

### Inside
title: One Secret, as kubectl shows it.
apiVersion: v1
kind: Secret
metadata:
  name: {1:db}
  namespace: {2:shop}
type: {3:Opaque}
data:
  username: c2hvcGFwcA==
  password: {4:V2ludGVyLUJvYXQtNDE=}

1. Its name
Applications ask for it by this name.

2. Which area
Rights are given out for each namespace, so a neighbour should not be able to see this.

3. What kind
Opaque means anything you like. Other kinds are for certificates, registry passwords and tokens.

4. The password
This is not encryption. Any computer turns it back at once, and it says "Winter-Boat-41".

### Opened
log: Kubernetes audit log | on the control plane
verb = get ~ list ! An application asks for one, by name. Listing them hands over every value.
objectRef.resource = secrets
objectRef.namespace = shop ~ (all of them)
user.username = system:node:worker-2 ~ system:serviceaccount:shop:web ! Workers fetch Secrets for the applications they run. An application seldom asks for itself.

### Check
- List who may get, list or watch Secrets, in each namespace and in the whole cluster.
- Look at who can start a container in a namespace. They can mount any Secret there, and read it.
- Change what was in the Secret. Deleting the object does not make the password safe again.

### Normal
Workers fetch Secrets when a container starts. Tools such as cert-manager and Helm read and write a good many of them.

### Stop
- Turn on encryption for stored Secrets, with a key that is kept outside the cluster.
- Give "get" on named Secrets only, and "list" to nobody who does not need it.
- Keep the real ones in a vault, and bring them in when they are needed.

### Find
Names in one namespace | kubectl get secrets -n shop | Any | command | Shows names and kinds, no values.
Who may read them? | kubectl auth can-i list secrets --as system:serviceaccount:shop:web -n shop | Any | command | Try it for each account.
Are they encrypted? | --encryption-provider-config, in /etc/kubernetes/manifests/kube-apiserver.yaml | Linux | path | If it is not there, they are not.
In Helm's own records | Secrets of the type helm.sh/release.v1 | Any | setting | Hold every setting that was given to the chart, passwords as well.

## kubernetes-service-account-tokens
also: service account token, /var/run/secrets/kubernetes.io/serviceaccount, projected token, automountServiceAccountToken
attack: T1528, T1552.007, T1550.001
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: attack-kubernetes-service-account-token-theft, attack-kubernetes-rbac-privilege-escalation, service-kubernetes-api
source: Kubernetes, service accounts | https://kubernetes.io/docs/concepts/security/service-accounts/
source: Kubernetes, setting them up | https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/
source: Kubernetes, how sign-in works | https://kubernetes.io/docs/reference/access-authn-authz/authentication/

Kubernetes gives nearly every container a token, in a file, so that the program inside can talk to the cluster. Most programs never do.

It is the first thing that an intruder looks at. If the account behind it has few rights, it is of little use. If somebody once gave it administrator rights "to make it work", one hole in a website is enough for the whole cluster.

### Inside
title: What the token says, once it has been read.
{
  "aud": {1:["https://kubernetes.default.svc"]},
  "sub": {2:"system:serviceaccount:shop:web"},
  "kubernetes.io": {
    "namespace": "shop",
    "pod": { "name": {3:"web-6d8f9c-x2k4q"} }
  },
  "exp": {4:1798114490}
}

1. Who will accept it
The cluster's own API server.

2. Which account
The namespace, then the name. "default" at the end is the account that you get if you do not choose one.

3. Which container
The token stops working when this one is gone. Older kinds had no such line, and lived for ever.

4. When it runs out
Kubernetes puts a fresh one in the file well before then.

### Opened
log: Falco alert, "Contact K8S API Server From Container" | on the worker
command = (none) ~ curl -k https://10.96.0.1/api/v1/namespaces ! A web shop does not explore the cluster.
k8s.pod.name = web-6d8f9c-x2k4q
container.image.repository = registry.corp.example/shop
then: In the cluster's audit log, look for the same account asking what it is allowed to do.

### Check
- Find out what the account may do, with "kubectl auth can-i --list --as".
- Delete the container. Its token dies with it, if it is of the newer kind.
- Look for old tokens that are saved as Secrets, since those never run out.

### Normal
Controllers, monitoring tools and operators use theirs constantly. An ordinary application does not touch the file.

### Stop
- Set automountServiceAccountToken to false wherever the program does not need it.
- Give each application an account of its own, and add rights one at a time.
- Remove tokens that are stored as Secrets.

### Find
In the container | /var/run/secrets/kubernetes.io/serviceaccount/token | Linux | path | Beside it are the namespace and the cluster's certificate.
On the worker | /var/lib/kubelet/pods/<uid>/volumes/kubernetes.io~projected/ | Linux | path | Root can read everybody's.
Old ones | kubectl get secrets -A --field-selector type=kubernetes.io/service-account-token | Any | command | The best answer is an empty list.

## kubernetes-kubeconfig
also: ~/.kube/config, admin.conf, KUBECONFIG, kubectl context
attack: T1552.001, T1552.004, T1078
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: attack-kubernetes-rbac-privilege-escalation, service-kubernetes-api, artefact-kubernetes-client-certificates-and-private-keys
source: Kubernetes, the kubeconfig file | https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/
source: Kubernetes, the certificates of a cluster | https://kubernetes.io/docs/setup/best-practices/certificates/
source: MITRE ATT&CK, Credentials In Files | https://attack.mitre.org/techniques/T1552/001/

This file tells kubectl which clusters you have, where they are and how to prove who you are. Many people have one file for all of them, from test to production.

Some entries hold a key that works by itself. The one made when a cluster is born, admin.conf, is the strongest of all, and gets copied to laptops because it always works.

### Inside
title: A file with one cluster. Long values are cut short.
clusters:
- name: prod
  cluster:
    server: {1:https://10.0.30.10:6443}
    certificate-authority-data: LS0tLS1C...
users:
- name: {2:kubernetes-admin}
  user:
    client-certificate-data: {3:LS0tLS1CRUdJTi...}
    client-key-data: {4:LS0tLS1CRUdJTi...}
contexts:
- name: prod
  context: (prod, as kubernetes-admin)

1. Where the cluster is
An inside address. A thief needs to be on the network, or on this laptop.

2. Just a label
You can call it anything. The real name is in the certificate.

3. The certificate
Read it to see who this is, and to which group they belong.

4. The private key
If you see this line, the file is all that anybody needs. A file that says "exec" here asks another program to sign you in, and is worth much less to a thief.

### Opened
log: Kubernetes audit log | on the control plane
user.username = a.khan@corp.example ~ kubernetes-admin ! The account from the first day of the cluster. People should be using their own names.
sourceIPs = 10.0.4.30 ~ 10.0.4.66
userAgent = kubectl/v1.31.0 (windows/amd64) ~ kubectl/v1.29.2 (linux/amd64)

### Check
- Read the certificate, and find out what its group may do.
- Look for everything that was done under this name since the day of the theft.
- Look for new accounts and new cluster-wide rights, which would outlast the stolen key.

### Normal
Each engineer has a file, used from the same laptop. Build servers have one with narrower rights.

### Stop
- Use sign-in through your company's identity system, so that the file holds no key.
- Leave admin.conf on the control plane, for emergencies.
- Do not open a kubeconfig from a stranger. It can run commands on your computer.

### Find
Yours | ~/.kube/config | Any | path | On Windows, %USERPROFILE%\.kube\config. KUBECONFIG may name others.
On the control plane | /etc/kubernetes/admin.conf and super-admin.conf | Linux | path | The second goes past all of the cluster's rules.
On small clusters | /etc/rancher/k3s/k3s.yaml | Linux | path | For k3s. Check that not everybody can read it.
Which key is this? | kubectl config view --raw -o jsonpath='{.users[0].user.client-certificate-data}' \| base64 -d \| openssl x509 -noout -subject -enddate | Linux | command | O is the group, and CN is the name.

## kubernetes-client-certificates-and-private-keys
also: Kubernetes client certificate, K8s client key, ca.key, /etc/kubernetes/pki, kubeadm certs
attack: T1552.004, T1649
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac, ref-linux-auditd-and-linux-auditing
links: artefact-kubernetes-kubeconfig, attack-kubernetes-rbac-privilege-escalation, service-etcd, service-kubelet
source: Kubernetes, the certificates of a cluster | https://kubernetes.io/docs/setup/best-practices/certificates/
source: Kubernetes, renewing them | https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/
source: Kubernetes, how sign-in works | https://kubernetes.io/docs/reference/access-authn-authz/authentication/

The parts of a cluster recognise each other by certificates, signed by the cluster's own authority. People can be given one too. The name and the groups are written inside.

Kubernetes has no way to cancel a certificate. One that has been stolen works until its last day, and if the authority's own key was taken, the thief can make as many as they like.

### Inside
title: What a client certificate says.
Subject: {1:O = system:masters}, {2:CN = kubernetes-super-admin}
Issuer: {3:CN = kubernetes}
Not After: {4:Dec 24 09:10:02 2027 GMT}
X509v3 Extended Key Usage:
    {5:TLS Web Client Authentication}

1. The group
system:masters is let in everywhere, and no rule can stop it. Few certificates should say this.

2. The name
This is what the audit log shows.

3. Who signed it
The cluster's own authority. Its key is the file ca.key.

4. When it ends
One year, if kubeadm made it. The authority itself lasts for ten.

5. What it is for
Proving who you are, as a visitor. A server's certificate says something else here.

### Opened
log: Audit log, a watched file | on the control plane
name = /etc/kubernetes/pki/ca.key
exe = /usr/local/bin/kube-controller-manager ~ /usr/bin/base64 ! Printed as text, so that it can be pasted somewhere else.
auid = unset ~ a.khan
key = k8s-pki
then: The new certificates that a thief makes with it are never recorded by the cluster. Only their use is.

### Check
- In the cluster's audit log, look for names and groups that you never gave a certificate to.
- If only one certificate was taken, remove the rights of the name in it. That works for all but system:masters.
- If ca.key was taken, replace the authority. It is a day's work, and there is no way round it.

### Normal
The control plane reads its keys when it starts. kubeadm renews them when you upgrade the cluster.

### Stop
- Give people short sign-ins through your identity system, not certificates.
- Keep ca.key off the servers, if you have somewhere safer for it.
- Limit who can become root on the control plane, and who can approve certificate requests.

### Find
The cluster's keys | /etc/kubernetes/pki/ | Linux | path | ca.key, front-proxy-ca.key and etcd/ca.key matter most. sa.key signs the containers' tokens.
A worker's own | /var/lib/kubelet/pki/ | Linux | path | Speaks for that one machine.
When do they end? | sudo kubeadm certs check-expiration | Linux | command | On the control plane.
Requests | kubectl get csr | Any | command | Shows who asked for a certificate lately, and who approved it.

## container-mounted-secrets-and-environment-values
also: docker inspect env, mounted secret, /run/secrets, secretKeyRef, envFrom
attack: T1552.001, T1552.007
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac, ref-linux-auditd-and-linux-auditing
links: attack-container-escape, attack-kubernetes-secrets-theft, artefact-kubernetes-secrets-objects, artefact-process-memory-and-proc-environment-data
source: Docker, secrets | https://docs.docker.com/engine/swarm/secrets/
source: Docker, docker inspect | https://docs.docker.com/reference/cli/docker/inspect/
source: Kubernetes, good practice for Secrets | https://kubernetes.io/docs/concepts/security/secrets-good-practices/

A program in a container gets its passwords in one of two ways: as settings when it starts, or as small files that appear inside the container.

Either way they are plain to anybody who gets in. Settings leak more easily. They turn up in error pages and crash reports, and one command on the server shows them for every container.

### Inside
title: Part of what docker inspect shows for one container.
"Config": {
  "Image": "registry.corp.example/shop:4.1",
  "Env": [
    {1:"NODE_ENV=production"},
    {2:"DB_PASSWORD=Winter-Boat-41"},
    {3:"DB_PASSWORD_FILE=/run/secrets/db"}
  ]
},
"Mounts": [ { "Source": {4:"/srv/shop/keys"}, "Destination": "/keys" } ]

1. An ordinary setting
Nothing to hide here.

2. A password as a setting
Everybody who may use Docker on this server can read it.

3. A better way
This says where the password is, and not what it is. The file exists only in memory.

4. A folder from the server
What is in it can be read inside and outside.

### Opened
log: Audit log, programs started | on the server
exe = /usr/bin/docker
proctitle = docker ps ~ docker inspect shop-web-1 shop-db-1 shop-mail-1 ! All of them, one after another. This is how the settings are read out.
auid = deploy ~ j.smith

### Check
- Look at what each container was given, and mark the ones that a stranger could have read.
- Look for a shell inside the container, and for "env" and "printenv" as commands.
- See whether the image has the password baked in. If so, everybody who fetched it has it as well.

### Normal
The program reads what it needs at the start. Monitoring tools ask Docker for a list, and seldom for the settings.

### Stop
- Use files for secrets, and settings for everything else.
- Let the application run as a user without rights, in a container that cannot be written to.
- Keep people out of the docker group on servers.

### Find
In Docker | docker inspect --format '{{json .Config.Env}}' <name> | Any | command | Works on stopped containers too.
As files, in Swarm and Compose | /run/secrets/ | Linux | path | Inside the container.
In Kubernetes | kubectl get pods -A -o yaml, then search for "env:" | Any | command | Shows passwords that were written straight into the plan.
In an image | docker history --no-trunc <image> | Any | command | Shows what was typed while the image was built.
