# Messages and coordination

reviewed: 2026-12-24

## amqp-rabbitmq
ports: 5671, 5672, 15672
also: RabbitMQ, AMQP 0-9-1, message queue, broker, guest account
attack: T1213, T1078.001, T1565.002, T1110
events: ref-linux-journalctl-and-linux-logging
links: service-apache-kafka, service-mqtt, attack-insecure-deserialization
source: RabbitMQ, who may connect | https://www.rabbitmq.com/docs/access-control
source: RabbitMQ, its log | https://www.rabbitmq.com/docs/logging
source: RabbitMQ, the management page | https://www.rabbitmq.com/docs/management
source: RabbitMQ, how AMQP works | https://www.rabbitmq.com/tutorials/amqp-concepts

RabbitMQ is a post office for programs. One leaves a message, such as "send this invoice", and another collects it when it is ready.

The messages often hold names, orders and passwords in the clear. Whoever can add one can give orders to the program that is waiting, and it seldom asks who sent them.

### Steps
who: a = Web shop | leaves messages | app
who: mq = RabbitMQ | holds them in queues | mail
who: b = Invoice maker | collects them | gear

a > mq: "I am shop", on port 5672
Each program signs in with a name, and enters one area, called a virtual host.
log: mq | RabbitMQ log | on the server
message = connection 10.0.8.3:50112 -> 10.0.8.9:5672: user 'shop' authenticated and granted access to vhost '/' ~ connection 198.51.100.21:40122 -> 10.0.8.9:5672: user 'admin' authenticated and granted access to vhost '/' ! An administrator's account, from outside.

a > mq: "Invoice for order 1043"
The message goes to a sorting desk, called an exchange, which picks the queue.
quiet: Messages are not logged one by one. ~ A forged message looks like all the others. The program at the far end has to check what it is given.

mq > b: "One for you"
It is removed once the program says that it is done.
quiet: The only trace is the count on the management page. ~ A queue with two readers, where you set up one. Somebody is quietly taking every other message.

### Check
- List the users, and see whether "guest" is still there.
- Open the management page on port 15672 from a desk, and try the obvious passwords.
- List who is connected to each queue, and match them with your programs.

### Normal
A handful of programs that stay connected for weeks. Queues that are nearly always empty.

### Stop
- Delete the guest account. It works only from the server itself, unless somebody changed that.
- Use port 5671, which is encrypted, and give each program rights to its own queues only.
- Hide the management page from everybody except administrators.

### Find
Its log | /var/log/rabbitmq/ | Linux | path | One file for each server in the group.
Its users | sudo rabbitmqctl list_users | Linux | command | Look at the tags. "administrator" can do everything.
Who is connected | sudo rabbitmqctl list_connections user peer_host state | Linux | command | Run it now and then, and compare.

## apache-kafka
ports: 9092
also: Kafka, event streaming, topic, consumer group
attack: T1213, T1565.001, T1190
events: ref-linux-journalctl-and-linux-logging
links: service-apache-zookeeper, service-amqp-rabbitmq, service-nats
source: Apache Kafka, security | https://kafka.apache.org/documentation/#security
source: Apache Kafka, who may do what | https://kafka.apache.org/41/security/authorization-and-acls/
source: Apache Kafka, how a decision is logged | https://github.com/apache/kafka/blob/trunk/metadata/src/main/java/org/apache/kafka/metadata/authorizer/StandardAuthorizerData.java

Kafka is a diary that many programs write in and many read from: clicks, payments, readings, one after another and in order.

It keeps everything for days or longer, so a new reader can start from the beginning and get the lot. Out of the box it asks nobody for a name, and encrypts nothing.

### Steps
who: a = Payment system | writes events | app
who: k = Kafka | keeps them in order | db
who: b = Fraud checker | reads them | gear

a > k: "I am payments"
Only if you have switched on sign-in. If not, everybody is called ANONYMOUS.
log: k | Kafka authoriser log | on the server
Principal = User:payments ~ User:ANONYMOUS ! No name was given. Anybody who can reach the port is this user.
host = 10.0.8.3 ~ 10.0.4.12

a > k: "Write this to the topic payments"
A topic is one diary. Rules can say who may write in it.
log: k | Kafka authoriser log | on the server
operation = WRITE
resource = Topic:LITERAL:payments
result = Allowed ~ Denied ! A program that suddenly asks for things it may not have. It is broken, or it is no longer yours.
then: Allowed requests are logged only at the DEBUG level. Refusals are always written.

k > b: "Here are the new ones"
Each group of readers has a bookmark, so that it carries on where it stopped.
quiet: Reading leaves no mark in the topic itself. ~ A new group, reading from the very first event, is somebody copying the diary. Groups can be listed, bookmarks and all.

### Check
- List the reader groups, and find the owner of each one.
- From a desk, try to list the topics with no name or password.
- Look for refusals from an account that never had any.

### Normal
A constant, even flow. The same groups read the same topics, and are never far behind.

### Stop
- Turn on sign-in and encryption for every listener, and an authoriser for the rules.
- Give each program its own account, with rights to the topics it needs.
- Keep port 9092 inside, along with the one the servers use between themselves.

### Find
Settings | /etc/kafka/server.properties | Linux | path | In a plain install, config/server.properties. PLAINTEXT in "listeners" means no protection.
Reader groups | kafka-consumer-groups.sh --bootstrap-server localhost:9092 --list | Any | command | Add --describe and a group for its bookmarks.
The rules | kafka-acls.sh --bootstrap-server localhost:9092 --list | Any | command | An empty list is an answer too.
The data | The folders in log.dirs | Linux | path | "Log" here means the diary, not an error log.

## nats
ports: 4222
also: NATS server, JetStream, publish and subscribe
attack: T1213, T1565.002, T1046
events: ref-linux-journalctl-and-linux-logging
links: service-apache-kafka, service-amqp-rabbitmq
source: NATS, security | https://docs.nats.io/nats-concepts/security
source: NATS, subjects and wildcards | https://docs.nats.io/nats-concepts/subjects
source: NATS, watching the server | https://docs.nats.io/running-a-nats-service/nats_admin/monitoring

NATS passes short messages between programs, very fast. A program listens to a subject, such as "orders.new", and gets whatever is said there.

One listener can ask for every subject at once, with a single character. If the server asks for no password, anybody who connects can hear the whole company's systems talking, and speak as any of them.

### Steps
who: a = Orders | speaks | app
who: n = NATS | passes it on | router
who: b = Stock | listens | app

b > n: "Tell me about orders.new"
The conversation is plain text, one order on each line.
log: n | The /connz page | on the NATS server
ip = 10.0.8.4 ~ 10.0.4.12 ! A desk computer.
subscriptions_list = orders.new ~ > ! That one character means every subject there is.
name = stock-service ~ (empty)
then: This page is off until you turn it on. Add ?subs=1 to see what each program listens to.

a > n: "orders.new: number 1043"
It does not know who is listening, or whether anyone is.
quiet: Messages are not kept or logged, unless JetStream is on. ~ A forged message is passed on just the same.

n > b: "Number 1043"
Everybody who asked gets a copy, at once.
quiet: Nothing is written down. ~ The eavesdropper got one too, and neither of the others can tell.

### Check
- Connect from a desk without a name, and listen to ">". You should be refused.
- Read the list of who is connected, and what each one listens to.
- See whether port 8222 answers. It is for your eyes, and it has no password.

### Normal
Many small messages between a few servers that know each other. Programs stay connected until they are restarted.

### Stop
- Give each program its own key or password, and say which subjects it may hear and speak on.
- Turn on TLS.
- Keep 4222, 6222 and 8222 away from desks.

### Find
Settings | /etc/nats-server.conf | Linux | path | The place varies. Look for -c in the command that started it.
Who is connected | curl http://127.0.0.1:8222/connz?subs=1 | Linux | command | Only if the page has been turned on.

## mqtt
ports: 1883, 8883
also: Mosquitto, IoT, broker, topic
attack: T1071.005, T1078.001, T1565.002
events: ref-network-telemetry-zeek
links: attack-c2-beaconing, service-amqp-rabbitmq, attack-unauthorised-control-commands-and-safety-system-manipulation
source: OASIS, MQTT version 5 | https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html
source: Mosquitto, its settings | https://mosquitto.org/man/mosquitto-conf-5.html
source: Mosquitto 2.0, what changed | https://mosquitto.org/documentation/migrating-to-2-0/
source: Claroty, malware that uses MQTT | https://claroty.com/team82/research/inside-a-new-ot-iot-cyber-weapon-iocontrol
source: Zeek, the MQTT logs | https://docs.zeek.org/en/master/scripts/base/protocols/mqtt/main.zeek.html

MQTT carries short messages between small devices: thermometers, light switches, meters, cars. They all connect to one server, called a broker, and speak through it.

Many brokers ask for no password. Then anybody can read every sensor, and can also send "open" to the door. Malware uses it too, since its traffic looks like a household gadget.

### Steps
who: s = Thermometer | sends readings | sensor
who: br = Broker | passes them on | router
who: app = Heating | listens and acts | gear

s > br: "I am therm-12"
The device gives itself a name, and a user name and password if the broker wants them.
log: br | Zeek mqtt_connect.log | on your network
client_id = therm-12 ~ mqtt-explorer-8f21 ! Looks like a tool on somebody's laptop.
connect_status = Connection Accepted
id.resp_p = 1883

app > br: "Tell me about floor 2"
A plus sign stands for any one level, and a hash for everything below.
log: br | Zeek mqtt_subscribe.log | on your network
topics = building/floor2/temp ~ # ! Everything that every device says.

s > br: "21.5"
The broker hands it to everyone who asked.
log: br | Zeek mqtt_publish.log | on your network
topic = building/floor2/temp ~ building/door1/set ! An order, not a reading.
payload = 21.5 ~ open
from_client = T

### Check
- Connect to the broker without a password, and listen to "#" for a minute.
- Look for connections on 1883 and 8883 that go out to the internet, and name each device.
- See which devices may send orders. Most should only send readings.

### Normal
Tiny messages on the same topics, every few seconds or minutes, from devices that never sleep.

### Stop
- Ask for a password or a certificate from every device. Mosquitto has done so by default since version 2.
- Use port 8883, which is encrypted.
- Write rules that say which device may use which topic.

### Find
Settings | /etc/mosquitto/mosquitto.conf | Linux | path | Look for allow_anonymous and acl_file.
Its log | /var/log/mosquitto/mosquitto.log | Linux | path | Look for "New client connected from".
Listen for yourself | mosquitto_sub -h broker.example -t '#' -v | Linux | command | Only on a broker that is yours.

## apache-zookeeper
ports: 2181, 2888, 3888
also: ZooKeeper, znode, coordination
attack: T1552, T1565.001, T1046
events: ref-linux-journalctl-and-linux-logging
links: service-apache-kafka, service-etcd, service-consul
source: ZooKeeper, administrator's guide | https://zookeeper.apache.org/doc/r3.9.4/zookeeperAdmin.html
source: ZooKeeper, who may read what | https://zookeeper.apache.org/doc/r3.9.4/zookeeperProgrammers.html
source: ZooKeeper, audit logs | https://zookeeper.apache.org/doc/r3.9.4/zookeeperAuditLogs.html

ZooKeeper is the shared notebook of a group of servers. It holds who is in charge, who is alive, and settings that all of them must agree on.

Older Kafka, Hadoop and many home-made systems lean on it. New pages in the notebook can usually be read and changed by anyone who connects, and passwords are often kept there.

### Steps
who: a = A server | part of a group | server
who: z = ZooKeeper | keeps the notebook | db

a > z: "I am here"
It opens a session, and has to keep saying so.
log: z | Zeek conn.log | on your network
id.orig_h = 10.0.8.3 ~ 10.0.4.12 ! Not one of the group.
id.resp_p = 2181

a > z: "Read /app/config"
Pages are arranged like folders. Each has its own list of who may do what.
quiet: Reading is not recorded, even when the audit log is on. ~ This is where passwords are lost, and nothing will show it.

a > z: "Change /app/config"
Every member that is watching the page hears about it at once.
log: z | ZooKeeper audit log | on the server
operation = setData ~ setAcl ! Somebody has changed who may use the page.
znode = /app/config
ip = 10.0.8.3 ~ 10.0.4.12
result = success

### Check
- Connect from a desk and list the pages. You should not be able to.
- Look for pages that anybody may change. Their list says "world:anyone:cdrwa".
- Search the values for passwords and keys.

### Normal
Long sessions from the same servers, tiny messages, and hardly any changes.

### Stop
- Let only the group's own servers reach 2181, 2888 and 3888.
- Set rules on the pages, and ask members to prove who they are.
- Move to the newer Kafka, which does not need it.

### Find
Settings | /etc/zookeeper/zoo.cfg | Linux | path | In a plain install, conf/zoo.cfg. dataDir says where the notebook is kept.
Look inside | zkCli.sh -server 127.0.0.1:2181 | Any | command | Then type ls /, and getAcl with a page.
Is the audit log on? | audit.enable=true in zoo.cfg | Any | path | Off at first.

## etcd
ports: 2379, 2380
also: etcdctl, Kubernetes datastore, key-value store
attack: T1552.007, T1613, T1565.001
events: ref-containers-devsecops-kubernetes-audit-logging-and-rbac
links: attack-kubernetes-secrets-theft, service-kubernetes-api, artefact-kubernetes-secrets-objects
source: etcd, security | https://etcd.io/docs/v3.6/op-guide/security/
source: Kubernetes, looking after etcd | https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/
source: Kubernetes, ports | https://kubernetes.io/docs/reference/networking/ports-and-protocols/

etcd is the memory of a Kubernetes cluster. Everything the cluster knows is in it, every Secret included.

Reaching it directly goes round all of Kubernetes' own rules. Kubernetes says plainly that access to etcd is the same as root on the whole cluster.

### Steps
who: api = API server | the only one who should ask | app
who: e = etcd | holds everything | db

api > e: "I am the API server"
Each side shows a certificate signed by etcd's own authority.
log: e | Zeek conn.log | on your network
id.orig_h = 10.0.30.10 ~ 10.0.30.42 ! A worker, not the control plane. Nothing on it needs etcd.
id.resp_p = 2379

api > e: "Give me /registry/secrets/shop/db"
Names look like paths, and values are packed objects.
quiet: etcd does not write down who read what. ~ The Kubernetes audit log is silent too, because the question never went through the API server. That gap is the point of this attack.

e > api: The object
Secrets come back as they were stored. Unless you set up encryption, that is as good as plain text.
log: e | Zeek conn.log | on your network
resp_bytes = 48211930 ~ 912004331 ! The size of the whole database, sent in one go to one address.

### Check
- From a worker, and from inside a container, try to reach port 2379.
- Look for etcdctl in shell history and in lists of programs that ran.
- Find the backups of etcd. They hold the same secrets, and are often left lying about.

### Normal
Only the API servers on 2379, and only etcd's own members on 2380. Both are busy and never stop.

### Stop
- Ask for a client certificate from everybody, and let only the API servers through the firewall.
- Turn on encryption of Secrets in Kubernetes, so that a stolen copy is no use without the key.
- Treat each backup like the live thing.

### Find
How it was started | /etc/kubernetes/manifests/etcd.yaml | Linux | path | Look for --client-cert-auth=true.
The data | /var/lib/etcd/ | Linux | path | On the control plane. Root only.
Its certificates | /etc/kubernetes/pki/etcd/ | Linux | path | Whoever has the healthcheck or server key here can ask it anything.

## consul
ports: 8300, 8301, 8302, 8500, 8600
also: HashiCorp Consul, service discovery, service mesh, gossip
attack: T1552, T1059, T1046, T1190
events: ref-linux-journalctl-and-linux-logging
links: service-hashicorp-vault, service-apache-zookeeper, attack-server-side-request-forgery
source: HashiCorp, Consul's ports | https://developer.hashicorp.com/consul/docs/reference/architecture/ports
source: HashiCorp, Consul's security model | https://developer.hashicorp.com/consul/docs/security/security-models/core
source: HashiCorp, Consul's settings, with the risk in script checks | https://developer.hashicorp.com/consul/docs/reference/agent/configuration-file/general
source: HashiCorp, audit logging | https://developer.hashicorp.com/consul/docs/monitor/log/audit

Consul is a phone book for servers. Programs sign themselves in, and others ask where to find them.

It also keeps settings, and checks that programs are healthy. On some set-ups a health check may be a script, so anybody who can add a check can run a command on that machine.

### Steps
who: a = Stock service | signs itself in | app
who: c = Consul | keeps the book | db
who: b = Web shop | looks things up | server

a > c: "I am stock, at 10.0.8.4"
To a Consul agent, over HTTP on port 8500. If the agent runs on the same machine, the network never sees this.
log: c | Zeek http.log | on your network
method = PUT
uri = /v1/agent/service/register ~ /v1/agent/check/register ! A new check, from somewhere that is not this machine. If it holds "Args", it is a command.
id.orig_h = 10.0.8.4 ~ 10.0.4.12

c > a: "Are you well?"
Every few seconds, by a web request or a script.
quiet: Only a change of health is logged. ~ With a script, look for new programs that have consul as their parent.

b > c: "Where is stock?"
Over DNS on port 8600, or over HTTP.
log: c | Zeek http.log | on your network
uri = /v1/health/service/stock ~ /v1/kv/?recurse=true ! Every setting that is stored here. People leave passwords in them.
status_code = 200

### Check
- From a desk, open port 8500. The web page should not appear.
- Look through the stored settings for passwords, and move them to Vault.
- Ask whether script checks are allowed to be added over the network.

### Normal
Constant chatter between all the agents on 8301, and lookups of the same few names.

### Stop
- Turn on ACLs with "deny" as the default, so that a token is needed for everything.
- Use -enable-local-script-checks in place of -enable-script-checks, if you need scripts at all.
- Keep port 8500 on 127.0.0.1.

### Find
Settings | /etc/consul.d/ | Linux | path | Look for enable_script_checks and the acl block.
Its data | /opt/consul/ | Linux | path | The place is set by data_dir.
Members | consul members | Linux | command | Every machine that has joined.
Stored settings | consul kv get -recurse | Linux | command | Read them as a thief would.

## hashicorp-vault
ports: 8200, 8201
also: Vault, OpenBao, secrets management, unseal, root token
attack: T1555, T1552, T1528
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: attack-secrets-manager-theft, artefact-vault-tokens-and-response-wrapping-tokens, service-consul
source: HashiCorp, making Vault safe | https://developer.hashicorp.com/vault/docs/concepts/production-hardening
source: HashiCorp, audit devices | https://developer.hashicorp.com/vault/docs/audit
source: HashiCorp, what an audit line holds | https://developer.hashicorp.com/vault/docs/audit/schema
source: HashiCorp, sealed and unsealed | https://developer.hashicorp.com/vault/docs/concepts/seal

Vault is a safe for passwords and keys. Programs prove who they are, get a token, and use it to fetch the one secret they need.

Everything worth stealing is in one place. The safe itself is strong, so thieves go for the tokens, or for a program whose token opens far too much.

### Steps
who: app = Web shop | needs a database password | app
who: v = Vault | the safe | lock

app > v: "I am the shop", with proof
The proof may be a Kubernetes token, a cloud identity, or a role and a password.
log: v | Vault audit log | on the Vault server
request.path = auth/kubernetes/login
request.remote_address = 10.0.30.42 ~ 10.0.4.12 ! The shop runs in the cluster. This is a desk.
auth.display_name = kubernetes-shop ~ root ! The root token has no limits. It should not exist from one day to the next.

v > app: "Here is a token, for one hour"
A list of policies says what the token can open.
quiet: The answer is part of the same record, with the token itself scrambled. ~ Check the policies on that record. "root" or "admin" should be very rare.

app > v: "secret/data/shop/db, please"
Each request has a line of its own, and so does each refusal.
log: v | Vault audit log | on the Vault server
request.operation = read ~ list ! Programs know the name of what they want. Somebody exploring has to ask for lists.
request.path = secret/data/shop/db ~ secret/metadata/
error = (none) ~ permission denied ! One is a mistake. A string of them is somebody trying doors.

### Check
- Count the different secrets that each token has read. For most programs the answer is one or two.
- Look for any use of the root token, and find out who made it.
- Confirm that the audit log is on, and that a copy goes somewhere else.

### Normal
The same programs, reading the same paths, many times an hour. People sign in now and then.

### Stop
- Cancel the root token as soon as the first set-up is done.
- Give each program its own policy, for its own paths, and short tokens.
- Turn on two audit devices. If the only one stops working, Vault stops answering.

### Find
Settings | /etc/vault.d/vault.hcl | Linux | path | Look for tls_disable, which should not be there.
Its storage | /opt/vault/data/ | Linux | path | Encrypted. It is of no use without the unseal keys.
Audit devices | vault audit list -detailed | Any | command | An empty list means that nobody is writing anything down.
A token left on disk | ~/.vault-token | Any | path | Put there each time somebody runs vault login.
