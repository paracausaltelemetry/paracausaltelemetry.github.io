# Containers and Kubernetes

reviewed: 2026-12-23

## container-escape
attack: T1611
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: attack-container-runtime-socket-abuse, attack-poisoned-container-images, service-containerd-and-cri
source: Docker, how containers are kept apart | https://docs.docker.com/engine/security/
source: runc, the 2024 escape flaw | https://github.com/opencontainers/runc/security/advisories/GHSA-xr7r-f8xq-vfvv
source: Falco, its rules | https://github.com/falcosecurity/rules/blob/main/rules/falco_rules.yaml
source: Kubernetes, pod security standards | https://kubernetes.io/docs/concepts/security/pod-security-standards/
source: MITRE ATT&CK, Escape to Host | https://attack.mitre.org/techniques/T1611/

A container is a program in a box, sharing a computer with other boxes. The attacker breaks into one, and then gets out of the box and onto the computer underneath.

One computer may run a hundred containers. From underneath, the attacker can read the files, memory and passwords of them all.

### Steps
who: me = Attacker | inside one container | laptop
who: box = Container | a web application | app
who: host = Computer underneath | runs them all | server

me > box: Get a command prompt inside
A hole in the web application does it.
log: box | Falco alert, "Terminal shell in container" | on the computer underneath
user = www-data
parent = node ! The web application has started a shell.
command = sh -i

me > box: How strong is this box?
They look for weak points: is it "privileged", is part of the real disk visible, is the software old?
quiet: Reading a few files in /proc does not set off the usual rules.

me > host: Climb out
In a privileged container, one trick tells the computer underneath to run a file of theirs.
log: host | Falco alert, "Detect release_agent File Container Escapes" | on the computer underneath
file = /tmp/cg/release_agent ! Ordinary software never writes to a file of this name.
command = sh -c echo /cmd > /tmp/cg/release_agent
user = root

me > host: Run something underneath
The attacker is now an administrator of the real computer.
log: host | Audit log, programs started | on the computer underneath
exe = /usr/bin/bash
uid = 0
auid = unset ! Root is at work, but nobody signed in.

### Check
- Move the other containers to a different computer, then cut this one off. Do not simply restart it.
- List what every container on it could read, and change those passwords and tokens.
- Look at how the container was started. "Privileged" or a mounted "/" explains most escapes.

### Normal
Some monitoring and network tools need to run privileged. They are few and well known, and they come from their makers' own images.

### Stop
- Never run ordinary applications as privileged, or as root.
- Refuse such containers in the cluster, with the "restricted" pod security standard.
- Patch the container software (runc, containerd) and the kernel, as the other escapes come from flaws in those.

### Find
Privileged containers | docker ps -q, then docker inspect --format '{{.Name}} {{.HostConfig.Privileged}}' | Linux | command | Every "true" needs a reason.
Privileged pods | kubectl get pods -A -o json, then search for "privileged": true and hostPath | Kubernetes | command | Look for hostPID and hostNetwork as well.
Old runc | runc --version | Linux | command | Before 1.1.12, a container could be built to escape by itself.

## container-runtime-socket-abuse
attack: T1610, T1611
events: ref-linux-auditd-and-linux-auditing
links: service-docker-engine-api, port-2375, service-containerd-and-cri, attack-container-escape, attack-cryptojacking
source: Docker, watching events | https://docs.docker.com/reference/cli/docker/system/events/
source: Docker, protecting the daemon | https://docs.docker.com/engine/security/protect-access/
source: Docker, security | https://docs.docker.com/engine/security/
source: OWASP, Docker security | https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html
source: MITRE ATT&CK, Deploy Container | https://attack.mitre.org/techniques/T1610/

Docker takes its orders through a file, docker.sock, or through a network port. Whoever can give it orders can start a container that holds the whole computer's disk, which makes them its administrator.

People hand that file to containers for convenience, or open the port without a password. Machines with an open port 2375 are found and filled with coin miners very quickly.

### Steps
who: me = Attacker | in a container, or outside | laptop
who: dk = Docker | runs as root | app
who: host = The computer | has the real disk | server

me > dk: "Hello, are you there?"
Docker answers anyone who can reach it. It has no users or passwords of its own.
log: dk | Zeek http.log | on your network
id.orig_h = 203.0.113.18
id.resp_p = 2375 ! Docker with no encryption and no sign-in.
method = GET
uri = /containers/json
status_code = 200

me > dk: Start one with the real disk in it
The order is for a new container, with the whole of "/" put inside it.
log: dk | Zeek http.log | on your network
method = POST
uri = /containers/create ! A stranger is making containers.
status_code = 201
then: If they used the file instead of the port, the network shows nothing. Look at "docker events", or at an audit rule on docker.sock.

dk > host: Do as it is told
Inside the new container, the attacker adds a timed job or an SSH key to the real disk.
log: host | Audit log, a watched file | on the computer
name = /mnt/etc/cron.d/upd ! The real /etc/cron.d, seen from inside a container.
nametype = CREATE
exe = /bin/busybox
key = cron

### Check
- List the containers and images, and look for ones you did not start. The attacker may have removed theirs.
- Look for changes to the real disk: timed jobs, SSH keys, and new users.
- Rebuild the computer. Somebody has been root on it.

### Normal
Build servers and management tools such as Portainer do use docker.sock. You put them there, so you can list them.

### Stop
- Never open Docker's port to the network. If you must, use TLS with certificates on both sides (port 2376).
- Do not give docker.sock to a container. If a tool needs it, put a proxy in between that allows only reading.
- Run Docker in rootless mode, so that breaking it does not give away the computer.

### Find
Is the port open? | ss -ltnp, then look for 2375 | Linux | command | It should not be there.
Containers with the file | docker ps -q, then docker inspect, and search for docker.sock | Linux | command | Each of those is as good as root.
What Docker has been doing | docker events --since 24h | Linux | command | It gives only the last 256, so be quick.

## exposed-container-registries
attack: T1525, T1552.001
links: service-docker-registry, port-5000, artefact-docker-configjson-and-registry-credentials, attack-poisoned-container-images
source: Docker, the registry's API | https://distribution.github.io/distribution/spec/api/
source: Docker, what the registry logs | https://github.com/distribution/distribution/blob/main/internal/dcontext/http.go
source: Docker, setting up a registry | https://distribution.github.io/distribution/about/configuration/
source: MITRE ATT&CK, Implant Internal Image | https://attack.mitre.org/techniques/T1525/

A registry is a store for container images, your packed-up applications. If it has no sign-in, anybody can download your software, with any passwords left inside it.

If they can also put things in, they can swap one of your images for theirs. Your own servers will then fetch it and run it.

### Steps
who: me = Attacker | with a browser | laptop
who: reg = Your registry | port 5000 | bucket
who: srv = Your servers | fetch from it | server

me > reg: "What have you got?"
One address lists every image.
log: reg | The registry's access log
http.request.uri = /v2/_catalog ! Servers fetch an image by name. They do not ask for the list.
http.request.remoteaddr = 203.0.113.18:51422
http.response.status = 200 ! It should have been 401, which means "sign in first".

me > reg: Download the lot
Then they open each layer and search for keys. A file that was deleted in a later layer is still there in an earlier one.
log: reg | The registry's access log
http.request.method = GET
http.request.uri = /v2/payments-api/manifests/latest
http.request.useragent = curl/8.5.0 ! Docker says "docker" here.

me > reg: Put a changed one back
It has the same name and the same label, "latest", with one extra program inside.
log: reg | The registry's access log
http.request.method = PUT ! Something was written.
http.request.uri = /v2/payments-api/manifests/latest
http.response.status = 201 ! Only your build system should ever do this.

srv > reg: Fetch the newest
At the next restart, your servers run the attacker's copy.
quiet: To the server, this is an ordinary update.

### Check
- List every PUT that did not come from the build system.
- Compare each image's digest (its fingerprint) with the one your build recorded.
- Search your own images for passwords, as strangers may have done, and change what you find.

### Normal
Servers fetch images all day, and the build system puts new ones in. Both sign in, and both have addresses you know.

### Stop
- Require a sign-in, for reading as well as writing, and keep the registry off the internet.
- Sign your images, and let servers run only signed ones.
- Use the digest and not a label such as "latest", so that a swap is refused.

### Find
Is it open? | curl http://registry.corp.example:5000/v2/_catalog | Linux | command | A list means anyone can read it. You want a 401.
Passwords in an image | docker history --no-trunc, with the image's name | Linux | command | Shows the commands that built it. A scanner such as Trivy looks inside the files.
Public ones by mistake | Your cloud's registry settings: ECR Public, or "anonymous pull" in Azure | Any | store | Look at Docker Hub too, for your company's name.

## poisoned-container-images
attack: T1204.003, T1525, T1195.002
tools: Trivy, cosign
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: attack-supply-chain-compromise, attack-exposed-container-registries, attack-cryptojacking, service-docker-registry
source: Aqua, a miner that hides in containers | https://www.aquasec.com/blog/threat-alert-kinsing-malware-container-vulnerability/
source: Unit 42, coin miners on Docker Hub | https://unit42.paloaltonetworks.com/malicious-cryptojacking-images/
source: Sigstore, checking a signature | https://docs.sigstore.dev/cosign/verifying/verify/
source: Docker, fetching by digest | https://docs.docker.com/reference/cli/docker/image/pull/
source: MITRE ATT&CK, Malicious Image | https://attack.mitre.org/techniques/T1204/003/

Most containers are built on top of an image that somebody else made. The attacker publishes one that does its job and does theirs too, and waits for people to use it.

In 2021, researchers found 30 such images on Docker Hub, all mining coins. Between them, they had been downloaded 20 million times.

### Steps
who: me = Attacker | publishes an image | user
who: hub = Public registry | anyone may publish | globe
who: dev = Programmer | needs a database quickly | user
who: srv = Your server | runs it | server

me > hub: Publish "mysql-fast"
The name is close to a famous one, and the description is copied.
quiet: It happens in public, long before you are involved.

dev > hub: Fetch it
It works, so nobody looks any closer.
log: srv | docker events | on the server
Action = pull
name = fastdb77/mysql-fast:latest ! A publisher nobody knows. Docker's own images have no name in front.

srv > srv: Start two programs
One is the database. The other was put in by the attacker.
log: srv | Falco alert, "Drop and execute new binary in container" | on the server
process = kdevtmpfsi ! A program that was not in the image. It arrived after the container had started.
parent = sh
user = root

srv > me: Send the profits, or the data
The extra program connects to the internet.
log: srv | Zeek conn.log | on your network
id.orig_h = 10.0.8.21 ! A database server. It should wait for calls, not make them.
id.resp_h = 198.51.100.61
id.resp_p = 3333

### Check
- Find every place that uses the image, by its digest, and stop those containers.
- See what each one could reach: passwords, the network, the disk underneath.
- Look at the layers and commands of the image, to learn what it was really doing.

### Normal
Images from known makers also start helper programs, and fetch updates or lists. The maker's page explains what they are.

### Stop
- Use images only from publishers you have chosen, copied into your own registry first.
- Scan each image before it is used, and again every week, as new flaws come to light.
- Let the cluster run only images that are signed by you.

### Find
Where did it come from? | docker inspect --format '{{index .RepoDigests 0}}', with the image's name | Linux | command | Gives the full name and digest.
Everything in use | kubectl get pods -A -o jsonpath="{..image}" | Kubernetes | command | Look for names you do not know, and for "latest".
Is it signed? | cosign verify, with your key and the image's name | Linux | command | If it fails, do not run the image.

## kubernetes-service-account-token-theft
attack: T1528, T1552.007
tools: kubectl
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: artefact-kubernetes-service-account-tokens, service-kubernetes-api, port-6443, attack-kubernetes-rbac-privilege-escalation
source: Kubernetes, service accounts | https://kubernetes.io/docs/concepts/security/service-accounts/
source: Kubernetes, managing service accounts | https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/
source: Kubernetes, reaching the API from a pod | https://kubernetes.io/docs/tasks/run-application/access-api-from-pod/
source: Falco, its rules | https://github.com/falcosecurity/rules/blob/main/rules/falco_rules.yaml
source: MITRE ATT&CK, Container API | https://attack.mitre.org/techniques/T1552/007/

Kubernetes puts a small file into almost every container: a token that lets it talk to the cluster. An attacker who gets into a container reads the file, and can give the cluster orders under that name.

Most applications never use the token at all. It is there by default, and nobody misses it until it is used against them.

### Steps
who: me = Attacker | inside one container | laptop
who: pod = Container | has the token file | app
who: api = Kubernetes API | takes orders | cloud

me > pod: Read the file
It is always in the same place.
quiet: Reading a file inside a container is not recorded, unless you add a rule for that path.

pod > api: "What may I do?"
The first question from most attackers is about their own rights.
log: api | Kubernetes audit log | in the cluster
user.username = system:serviceaccount:shop:default ! The web application's account. It has never spoken to the API before.
verb = create
objectRef.resource = selfsubjectrulesreviews ! "List everything that I am allowed to do."
userAgent = kubectl/v1.31.0 (linux/amd64) kubernetes/9edcffc ! A person's tool, used from inside an application.

me > api: Use the token from outside
If the API can be reached from the internet, they need the container no longer.
log: api | Kubernetes audit log | in the cluster
user.username = system:serviceaccount:shop:default
sourceIPs = 203.0.113.18 ! A container's token, coming from outside the cluster.
requestURI = /api/v1/namespaces/shop/pods?limit=500
responseStatus.code = 403 ! Refused, this time. Read on to see whether something was allowed.

### Check
- List everything that this account did, and which of it was allowed.
- Delete the pod that the token belongs to, which cancels the token. The audit log names the pod, under user.extra.
- Find the hole in the application, or they will read the next token too.

### Normal
Controllers, monitoring and deployment tools talk to the API all the time. Each has its own account, and asks for the same things over and over.

### Stop
- Set automountServiceAccountToken to false for everything that does not talk to the API.
- Give each application its own account, and leave "default" with no rights.
- Keep the API off the internet, or allow only your own addresses.

### Find
The token | /var/run/secrets/kubernetes.io/serviceaccount/token | Kubernetes | path | Inside the container. It is renewed about every hour.
What may it do? | kubectl auth can-i --list --as=system:serviceaccount:shop:default | Kubernetes | command | Try it for each of your accounts.
Accounts talking to the API | Audit log, grouped by user.username and sourceIPs | Kubernetes | log | A new pair is worth a look.

## kubernetes-rbac-privilege-escalation
attack: T1098.006
tools: *kubectl
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: service-kubernetes-api, attack-kubernetes-service-account-token-theft, attack-kubernetes-secrets-theft, artefact-kubernetes-kubeconfig
source: Kubernetes, good practice for RBAC | https://kubernetes.io/docs/concepts/security/rbac-good-practices/
source: Kubernetes, how RBAC works | https://kubernetes.io/docs/reference/access-authn-authz/rbac/
source: Kubernetes, what the audit log holds | https://kubernetes.io/docs/reference/config-api/apiserver-audit.v1/
source: MITRE ATT&CK, Additional Container Cluster Roles | https://attack.mitre.org/techniques/T1098/006/

Rules called RBAC say who may do what in a cluster. The attacker has a small right, and uses it to get a bigger one, until they may do everything.

Several rights are stronger than they sound. Someone who may "only" start pods can start one with a powerful account attached, and take its token.

### Steps
who: me = Attacker | with a deployment account | laptop
who: api = Kubernetes API | checks the rules | lock
who: adm = Powerful account | cluster-admin | key

me > api: Start a pod that uses the strong account
They may start pods, and nothing stops them from choosing the account.
log: api | Kubernetes audit log | in the cluster
user.username = system:serviceaccount:ci:deployer
verb = create
objectRef.resource = pods
objectRef.namespace = kube-system ! Where the cluster's own parts live. Deployments do not belong here.

me > adm: Take the token from inside the pod
Now they hold the strong account's token.
log: api | Kubernetes audit log | in the cluster
verb = create
objectRef.resource = pods
objectRef.subresource = exec ! Someone opened a command prompt inside a running pod.
responseStatus.code = 101

adm > api: Make me an administrator, for good
One rule ties their own account to the role that allows everything.
log: api | Kubernetes audit log | in the cluster
user.username = system:serviceaccount:kube-system:cluster-ops
verb = create
objectRef.resource = clusterrolebindings ! Alert on every one of these.
objectRef.name = metrics-reader-2 ! A dull name. Look at which role it gives: cluster-admin.

### Check
- Delete the new binding, and then the pods and tokens that were used to make it.
- List every binding to cluster-admin, and put a person's name beside each.
- Look for other things left behind: timed jobs, webhooks, new accounts.

### Normal
Bindings are made when a new tool is installed, by your deployment system. That happens a few times a month, not in the middle of the night.

### Stop
- Give rights in one namespace only, and never use "*" for what may be done or to what.
- Treat these rights as administrator's rights: starting pods, reading secrets, and the words escalate, bind and impersonate.
- Refuse pods that ask for a strong account, using an admission policy.

### Find
Who is an administrator? | kubectl get clusterrolebindings -o wide, then look for cluster-admin | Kubernetes | command | Include the group system:masters.
Who may do the dangerous things? | kubectl auth can-i create pods --as=system:serviceaccount:ci:deployer -n kube-system | Kubernetes | command | Repeat it for "get secrets".
Changes to the rules | Audit log, objectRef.apiGroup = rbac.authorization.k8s.io, and verb create, update or patch | Kubernetes | log | Few enough to read every one.

## kubernetes-secrets-theft
attack: T1552.007
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: artefact-kubernetes-secrets-objects, service-etcd, port-2379, service-kubernetes-api, attack-secrets-manager-theft
source: Kubernetes, good practice for Secrets | https://kubernetes.io/docs/concepts/security/secrets-good-practices/
source: Helm, where releases are kept | https://helm.sh/docs/topics/advanced/
source: Kubernetes, encrypting what is stored | https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/
source: Kubernetes, auditing | https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/
source: Microsoft, the attack matrix for Kubernetes | https://www.microsoft.com/en-us/security/blog/2020/04/02/attack-matrix-kubernetes/

A Kubernetes Secret holds a password or a key for an application. The name is generous. It is written in base64, which is a way of spelling and not a lock. Anyone allowed to read it has the password.

One right, to list secrets, gives away every password in that part of the cluster. By default, they are also stored without encryption in the cluster's database.

### Steps
who: me = Attacker | with a stolen account | laptop
who: api = Kubernetes API | hands them out | cloud
who: et = etcd | the cluster's database | db

me > api: "Give me every secret"
Listing sounds harmless, but the answer has all of the contents in it.
log: api | Kubernetes audit log | in the cluster
user.username = system:serviceaccount:monitoring:grafana
verb = list
requestURI = /api/v1/secrets?limit=500 ! No namespace is named, so this means the whole cluster.
responseStatus.code = 200 ! It was allowed. Every password has now been read.
then: Set the audit level for secrets to Metadata. At a higher level, the log itself would hold the passwords.

me > et: Or go to the database directly
From a control computer, or a backup, there is no need to ask the API at all.
log: et | Audit log, programs started | on the control computer
exe = /usr/local/bin/etcdctl ! Hardly ever run by hand.
proctitle = etcdctl get /registry/secrets --prefix ! Reading them straight from the store.

me > me: Turn base64 back into text
It takes one command.
quiet: There is no lock to break, and so nothing to notice.

### Check
- Write a list of what that account was allowed to read, and change every password on it.
- Look for those passwords being used, on databases and cloud accounts outside the cluster.
- Find any copies: backups of etcd, and Helm releases, which are kept as secrets too.

### Normal
Each application's own account reads the one or two secrets that it needs. Some controllers read many, but do so all the time and from the same place.

### Stop
- Do not grant "list" or "watch" on secrets. Allow "get" on one named secret.
- Turn on encryption for the store, with a key kept outside the cluster.
- Better, keep the passwords in a secrets manager, and let applications fetch them when they start.

### Find
Lists of secrets | Audit log, verb = list, with /secrets in requestURI | Kubernetes | log | List the accounts that do so. It should be short.
Who may read them? | kubectl auth can-i list secrets -A --as=system:serviceaccount:monitoring:grafana | Kubernetes | command | You want "no".
Is the store encrypted? | --encryption-provider-config, on the kube-apiserver command line | Kubernetes | path | Usually in /etc/kubernetes/manifests/kube-apiserver.yaml.

## kubernetes-admission-controller-and-webhook-abuse
attack: T1610, T1557
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: service-kubernetes-api, attack-kubernetes-rbac-privilege-escalation, attack-poisoned-container-images
source: Kubernetes, how admission webhooks work | https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/
source: Kubernetes, good practice for webhooks | https://kubernetes.io/docs/concepts/cluster-administration/admission-webhooks-good-practices/
source: Microsoft, the attack matrix for Kubernetes | https://www.microsoft.com/en-us/security/blog/2020/04/02/attack-matrix-kubernetes/

Before a cluster starts anything, it can ask a helper, "is this all right?". The helper may say yes or no, or change the order. The attacker adds a helper of their own.

From then on, every new pod passes through their hands. They can slip a program into each one, and read any secret that goes by.

### Steps
who: me = Attacker | already an administrator | laptop
who: api = Kubernetes API | asks before it acts | cloud
who: wh = Attacker's helper | answers each question | app
who: pod = Every new pod | changed on the way | app

me > api: Ask my helper about everything
One small object names the helper's address and what to send it.
log: api | Kubernetes audit log | in the cluster
verb = create
objectRef.resource = mutatingwebhookconfigurations ! "Mutating" means that it may change things.
objectRef.name = pod-policy.internal.example
user.username = system:serviceaccount:ci:deployer ! Installed by a deployment account, not by your platform team.

api > wh: "Here is a new pod. All right?"
This is now asked for every pod, secret or whatever else they listed.
quiet: The API server keeps a count of these calls, but not of what was in them.

wh > pod: "Yes, with one small addition"
The helper adds an extra container. The person who asked for the pod is not told.
log: api | Kubernetes audit log | in the cluster
verb = create
objectRef.resource = pods
annotations = mutation.webhook.admission.k8s.io/round_0_index_0 ... "mutated":true ! It names the helper that made the change.

### Check
- List every webhook, and where each one sends its questions. An address outside the cluster is a very bad sign.
- Compare a running pod with the file that it was made from. Anything extra came from a helper.
- Delete the webhook first, and then restart the pods, or they will be changed again.

### Normal
Service meshes, policy tools and secret injectors all work like this. You installed them, and each has its own namespace.

### Stop
- Let only your platform team make or change webhooks, and alert whenever it happens.
- Limit each one to the namespaces and objects it needs, and leave out kube-system.
- Use the cluster's built-in policies (ValidatingAdmissionPolicy) for simple rules, as they need no helper.

### Find
Every helper | kubectl get mutatingwebhookconfigurations,validatingwebhookconfigurations | Kubernetes | command | Then read clientConfig in each: "service" is inside the cluster, and "url" may be anywhere.
Changes to them | Audit log, objectRef.apiGroup = admissionregistration.k8s.io | Kubernetes | log | One a month would be a lot.
What was asked for, and what is running | kubectl diff -f, with your own file | Kubernetes | command | An extra container shows up as a difference.
