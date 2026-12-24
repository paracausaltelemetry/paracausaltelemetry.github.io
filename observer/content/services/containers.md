# Containers

reviewed: 2026-12-24

## kubernetes-api
ports: 6443
also: kube-apiserver, kubectl, K8s, control plane, RBAC
attack: T1609, T1610, T1613, T1098.006
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: attack-kubernetes-rbac-privilege-escalation, attack-kubernetes-secrets-theft, service-kubelet, service-etcd, artefact-kubernetes-kubeconfig
source: Kubernetes, how a request is decided | https://kubernetes.io/docs/concepts/security/controlling-access/
source: Kubernetes, auditing | https://kubernetes.io/docs/tasks/debug/debug-cluster/audit/
source: Kubernetes, securing a cluster | https://kubernetes.io/docs/tasks/administer-cluster/securing-a-cluster/

This is the front desk of a Kubernetes cluster. People, programs and the cluster's own parts all come here to ask for things: start this, show me that, delete the other.

Whoever may ask for enough here owns every container, every Secret and, in practice, every machine. Because everything passes this one desk, its audit log is also the best record you can get.

### Steps
who: you = Administrator | runs kubectl | laptop
who: api = API server | the front desk | app
who: n = Worker node | runs the containers | server

you > api: "I am a.khan"
With a certificate or a token. The server works out who you are, then what you may do.
log: api | Kubernetes audit log | on the control plane
user.username = a.khan@corp.example ~ system:anonymous ! Nobody. Some small answers are allowed to strangers, and these should not get more than that.
sourceIPs = 203.0.113.20 ~ 198.51.100.40
userAgent = kubectl/v1.31.0 ~ curl/8.5.0 ! Somebody is talking to it by hand.

you > api: "Start three copies of the shop"
Rules can still change the request, or turn it away, before it is saved.
log: api | Kubernetes audit log | on the control plane
verb = create
objectRef.resource = deployments ~ clusterrolebindings ! This hands out rights over the whole cluster.
responseStatus.code = 201

api > n: "One of them is yours"
The worker is watching for news, and starts the container by itself.
quiet: The node's own agent reports back that it is running. ~ A container with the host's disk mounted inside is not a shop. Read what was asked for, not only that something was.

### Check
- Search for 403 answers, and group them by user. Somebody finding out what they may do collects many.
- List everybody who is bound to cluster-admin.
- Look for "exec" into containers. It is a person at a keyboard inside your application.

### Normal
Mostly the cluster talking to itself, thousands of times an hour. People and deployment tools are a small part.

### Stop
- Keep it off the internet, or let only known addresses reach it.
- Give people and programs the smallest role that works, in one namespace.
- Turn on the audit log. On many clusters it is off, or costs extra.

### Find
How it was started | /etc/kubernetes/manifests/kube-apiserver.yaml | Linux | path | Look for --audit-log-path and --anonymous-auth.
The way in for administrators | /etc/kubernetes/admin.conf | Linux | path | Full control, in one file.
What may I do? | kubectl auth can-i --list | Any | command | Add --as to ask on behalf of somebody else.
Its keys | /etc/kubernetes/pki/ | Linux | path | ca.key can make anybody an administrator.

## kubelet
ports: 10250
also: node agent, 10255, kubeletctl
attack: T1609, T1613, T1552.007
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: service-kubernetes-api, service-containerd-and-cri, attack-container-escape, attack-kubernetes-service-account-token-theft
source: Kubernetes, who may use the kubelet | https://kubernetes.io/docs/reference/access-authn-authz/kubelet-authn-authz/
source: Kubernetes, its options | https://kubernetes.io/docs/reference/command-line-tools-reference/kubelet/
source: Kubernetes, securing a cluster | https://kubernetes.io/docs/tasks/administer-cluster/securing-a-cluster/

The kubelet is the agent on each worker machine. It starts the containers that belong there, and says how they are.

It has a small web service of its own, which can run a command inside any container on that machine. By default strangers are let in to ask, so everything depends on the setting that decides what they may do.

### Steps
who: api = API server | gives the orders | app
who: k = kubelet | on the worker | gear
who: c = Container | the web shop | app

api > k: "How is everything?"
The control plane signs in with a certificate.
log: k | Zeek conn.log | on your network
id.orig_h = 10.0.30.10 ~ 10.244.2.17 ! An address from inside a container. Containers have no business here.
id.resp_p = 10250

k > c: Start, watch, restart
It reads the plan, and keeps the containers matching it.
quiet: What it does shows up as events in the cluster. ~ A command sent straight to this port skips the API server. The cluster's audit log never hears of it.

api > k: "Run this inside the shop"
This is what happens behind "kubectl exec".
log: c | Falco alert, "Terminal shell in container" | on the worker
user = root
parent = runc
command = sh ~ cat /var/run/secrets/kubernetes.io/serviceaccount/token ! The container's own key to the cluster is being read.

### Check
- From inside a container, ask https://<node>:10250/pods. The right answer is "Unauthorized" or "Forbidden".
- Look for port 10255, the old one with no sign-in at all.
- When Falco sees a shell, look for the matching "exec" in the audit log. If there is none, it came through here.

### Normal
The control plane and the metrics server call often. Nobody else does.

### Stop
- Set anonymous sign-in to false, and authorisation to Webhook, on every worker.
- Set the read-only port to 0.
- Block containers from reaching port 10250, with a network policy or a firewall.

### Find
Settings | /var/lib/kubelet/config.yaml | Linux | path | Look under authentication and authorization.
Its own key to the cluster | /etc/kubernetes/kubelet.conf | Linux | path | Points to the certificates in /var/lib/kubelet/pki/.
Its log | journalctl -u kubelet | Linux | command | Long, but it shows failed requests.
Everything it is running | /var/lib/kubelet/pods/ | Linux | path | Mounted Secrets are in here too, for root to read.

## containerd-and-cri
also: containerd, CRI-O, crictl, ctr, runc, container runtime
attack: T1610, T1609, T1611
events: ref-linux-auditd-and-linux-auditing
links: attack-container-runtime-socket-abuse, attack-container-escape, service-kubelet, service-docker-engine-api
source: Kubernetes, the Container Runtime Interface | https://kubernetes.io/docs/concepts/containers/cri/
source: containerd, running it | https://github.com/containerd/containerd/blob/main/docs/ops.md
source: Kubernetes, crictl | https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/

containerd is the part that really starts containers. Kubernetes tells it what to do through a fixed set of requests, the Container Runtime Interface, and never touches the containers itself.

It listens on a file, called a socket, and not on the network. Whoever may write to that file is as good as root, because they can start a container that holds the whole disk.

### Steps
who: k = kubelet | gives orders | gear
who: c = containerd | on the same machine | app
who: x = Container | the result | bucket

k > c: "Fetch this image"
The order goes through the socket, which only root can open.
log: c | systemd journal | on the worker
SYSLOG_IDENTIFIER = containerd
MESSAGE = PullImage "registry.corp.example/shop:4.1" ~ PullImage "docker.io/library/alpine:latest" ! An empty Linux from the public registry. It is a favourite for getting at the host's disk.

k > c: "Make a container, and start it"
containerd asks runc to build the walls, then leaves it to run.
log: c | systemd journal | on the worker
SYSLOG_IDENTIFIER = containerd
MESSAGE = StartContainer for "7f3a..." returns successfully

c > x: Your program runs
From the machine's side it is an ordinary process, below a helper called containerd-shim.
log: x | Audit log, programs started | on the worker
exe = /usr/local/bin/node ~ /usr/bin/ctr ! The tool for talking to containerd by hand. On a worker, hardly anybody uses it.
auid = unset ~ 1001 ! Started by a person who signed in.

### Check
- Compare what crictl lists on a machine with what Kubernetes thinks is there. Extra ones were started by hand.
- Look for containers that have the socket mounted inside.
- See who belongs to any group that may open the socket.

### Normal
Images fetched when something new is deployed, and the same few starting and stopping. No people involved.

### Stop
- Leave the socket for root only.
- Do not mount it into containers. If a tool insists on it, find another tool.
- Let the workers fetch images only from your own registry.

### Find
The socket | /run/containerd/containerd.sock | Linux | path | For CRI-O, /run/crio/crio.sock.
Settings | /etc/containerd/config.toml | Linux | path | Where images may come from, and which runtime is used.
Images and layers | /var/lib/containerd/ | Linux | path | Files from inside every container, seen from outside.
What is running | sudo crictl ps -a | Linux | command | With ctr, add -n k8s.io, or you see an empty list.

## docker-engine-api
ports: 2375, 2376
also: Docker, dockerd, docker.sock, Moby
attack: T1610, T1609, T1611, T1496.001
events: ref-linux-auditd-and-linux-auditing
links: attack-container-runtime-socket-abuse, attack-cryptojacking, attack-container-escape, service-containerd-and-cri
source: Docker, protecting the socket | https://docs.docker.com/engine/security/protect-access/
source: Docker, security | https://docs.docker.com/engine/security/
source: Docker, the events it reports | https://docs.docker.com/reference/cli/docker/system/events/

When you type a docker command, it only passes your words to a service that does the work. This is how you talk to that service.

The service runs as root, and does whatever it is told. On port 2375 it asks nobody for a name, and robots find such a port within hours and start mining coins on it.

### Steps
who: you = docker command | what you type | laptop
who: d = Docker service | runs as root | app
who: x = Container | the result | bucket

you > d: "GET /version"
Through a local file as a rule, or over the network if somebody opened a port.
log: d | Zeek http.log | on your network
id.resp_p = 2375
uri = /version
id.orig_h = 10.0.9.5 ~ 198.51.100.21 ! From the internet, and there is no password. This machine is no longer yours alone.

you > d: "Create a container from this"
The request says which image, which command, and which of the host's folders to share.
log: d | docker events | on the server
Action = create
image = registry.corp.example/shop:4.1 ~ alpine:latest ! Look at its mounts with docker inspect. If one is "/", the whole disk is inside.
name = shop ~ upbeat_hopper ! A name that Docker made up. People and tools usually pick their own.

d > x: Start it
Containers keep running after you have gone.
log: x | docker events | on the server
Action = start ~ exec_create: sh ! A command prompt inside a running container.

### Check
- Try port 2375 on each of your servers from another machine. It should be closed on all of them.
- Look for containers that nobody recognises, stopped ones too.
- List who is in the docker group. Each of them can become root.

### Normal
On a developer's laptop, all day long. On a server, only when something is deployed.

### Stop
- Never open port 2375. Use SSH, or port 2376 with a certificate on both sides.
- Do not mount docker.sock into a container.
- Try rootless mode, so that a break-in does not reach root.

### Find
The socket | /var/run/docker.sock | Linux | path | Owned by root and the docker group.
Settings | /etc/docker/daemon.json | Linux | path | Look for "hosts". It may also be in the service file.
On Windows | \\.\pipe\docker_engine | Windows | path | The same thing, as a named pipe.
What has happened | docker events --since 24h | Any | command | It remembers only the last few hundred, so send it to your log server.

## docker-registry
ports: 443, 5000
also: container registry, Distribution, Harbor, image repository
attack: T1525, T1204.003, T1552.001, T1213
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: attack-exposed-container-registries, attack-poisoned-container-images, artefact-docker-configjson-and-registry-credentials
source: Distribution, setting up a registry | https://distribution.github.io/distribution/about/deploying/
source: Distribution, its settings | https://distribution.github.io/distribution/about/configuration/
source: Distribution, the requests it answers | https://distribution.github.io/distribution/spec/api/

A registry stores container images, ready to be fetched and run. Think of an app store for your own servers.

An image holds your code, and too often a password that was meant to be removed. If a stranger can store images too, your own servers will fetch and run whatever they put there.

### Steps
who: b = Build server | makes images | gear
who: r = Registry | stores them | bucket
who: n = Your servers | run them | server

b > r: "Store shop:4.1"
Large pieces go first, then a small list that ties them together.
log: r | The registry's access log | on the registry
http.request.method = PUT
http.request.uri = /v2/shop/manifests/4.1 ~ /v2/shop/manifests/latest ! An existing name was given a new meaning. Whoever fetches it next gets this one.
http.request.remoteaddr = 10.0.9.20:51422 ~ 10.0.4.12:50113 ! Not the build server.

n > r: "Give me shop:4.1"
Only the pieces that the server does not have yet are sent.
log: r | The registry's access log | on the registry
http.request.uri = /v2/shop/manifests/4.1 ~ /v2/_catalog ! "List everything you have." Servers know the name of what they want.
http.response.status = 200

r > n: The image
It is unpacked, and it runs.
quiet: The fetch is logged, and what the image does is not. ~ If the image was swapped, the first sign is on your servers: a program that was not there yesterday.

### Check
- Ask for /v2/_catalog from outside, with no password.
- Compare the build server's list of images with the registry's. Extra ones came from somewhere else.
- Scan the images you already have for keys and passwords.

### Normal
A few images stored on each working day, all by the build server. Many fetches when something is deployed.

### Stop
- Ask for a name and password, even for fetching. A plain registry asks for neither.
- Let only the build server store images.
- Fetch by digest, the long number, since a tag can be moved.

### Find
Settings | /etc/distribution/config.yml | Linux | path | On older versions, /etc/docker/registry/config.yml.
The images | /var/lib/registry/ | Linux | path | Named by checksum.
What it holds | curl -s https://registry.corp.example/v2/_catalog | Any | command | Add a name and /tags/list for its versions.

## docker-swarm
ports: 2377, 4789, 7946
also: swarm mode, overlay network, VXLAN, join token
attack: T1610, T1552.007, T1609
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: service-docker-engine-api, service-kubernetes-api
source: Docker, starting a swarm | https://docs.docker.com/engine/swarm/swarm-tutorial/
source: Docker, adding machines | https://docs.docker.com/engine/swarm/join-nodes/
source: Docker, how machines trust each other | https://docs.docker.com/engine/swarm/how-swarm-mode-works/pki/
source: Docker, looking after a swarm | https://docs.docker.com/engine/swarm/admin_guide/

Swarm joins several Docker machines, so that they act as one. It is a smaller, simpler cousin of Kubernetes.

A new machine joins with one line of text, called a token. There are two: one makes a worker, and the other makes a manager, who can run anything anywhere. Both work until somebody changes them.

### Steps
who: w = New machine | wants to join | server
who: m = Manager | knows the plan | app
who: o = Other workers | run containers | server

w > m: "Here is my token"
The manager gives it a certificate, and from then on both sides prove who they are.
log: m | docker events | on the manager
Type = node
Action = create
name = worker-3 ~ DESKTOP-7QK2 ! Did anybody add a machine today? Look at its address with docker node inspect.

m > w: "Run two copies of the shop"
Managers hand out the work, and move it when a machine dies.
log: m | docker events | on the manager
Type = service
Action = update
name = shop ~ sys-helper ! Nobody deployed this. If it is "global", it runs on every machine.

w > o: Traffic between containers
It is wrapped in VXLAN on UDP 4789, as if all of them shared one network.
quiet: This traffic is not encrypted, unless the network was made with that option. ~ Anybody who can send packets to this port may be able to put their own inside.

### Check
- List the machines, and match each one with a real server.
- Search scripts and wikis for text that begins with SWMTKN. It is a join token.
- List the services, and look for any that mount the host's disk.

### Normal
The same machines from week to week. Services change when somebody deploys.

### Stop
- Change both tokens after each time you add a machine.
- Let only the swarm's own machines reach these three ports.
- Lock the managers, so that a stolen disk does not give up its keys.

### Find
Machines | docker node ls | Any | command | Run it on a manager.
Services | docker service ls | Any | command | Then docker service inspect, for its mounts.
Change the tokens | docker swarm join-token --rotate worker | Any | command | Then the same for manager.
