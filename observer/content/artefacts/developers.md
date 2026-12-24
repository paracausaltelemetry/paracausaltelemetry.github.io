# Developers' secrets

reviewed: 2026-12-24

## git-credential-stores-and-personal-access-tokens
also: PAT, .git-credentials, GitHub token, ghp_, credential helper, gh auth
attack: T1552.001, T1528, T1213.003
events: ref-containers-devsecops-ci-cd-pipeline-telemetry, evt-4688
links: attack-api-key-exposure-and-abuse, attack-application-token-theft, artefact-source-repositories-containing-secrets, artefact-windows-credential-manager-and-vault
source: Git, the store that keeps passwords in a file | https://git-scm.com/docs/git-credential-store
source: Git, helpers for passwords | https://git-scm.com/docs/gitcredentials
source: GitHub, personal access tokens | https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
source: GitHub, how its tokens are made | https://github.blog/engineering/platform-security/behind-githubs-new-authentication-token-formats/

Git has to prove who you are each time that it sends or fetches code. Most people use a token, a long password made by a machine, and let Git remember it.

A token of the older kind can do whatever you can do, in every repository that you can reach. With one, a thief can copy the code of a whole company, or add a few lines to it.

### Inside
title: The simplest store of all, a file called .git-credentials. The token is cut short.
https://{1:j-smith}:{2:ghp_}{3:x7Kd...}{4:2mQ9}@{5:github.com}

1. The account
As it is known on that website.

2. What sort of token
GitHub puts its kind at the front. ghp_ is a personal token of the older sort, and github_pat_ is the newer one, with narrower rights.

3. The secret
Not encrypted in any way. Git's own manual warns you about that.

4. A check at the end
The last six characters are worked out from the rest. Scanners use them to tell a real token from random text.

5. Where it works
There is a line for each website.

### Opened
log: GitHub audit log | in the organisation's settings
action = git.clone
repo = corp/shop ~ corp/payroll ! Then corp/hr, corp/vpn and forty more, within a minute. This person had never opened them.
actor = j-smith
actor_ip = 203.0.113.20 ~ 198.51.100.91
programmatic_access_type = Personal access token (classic)
then: Only GitHub Enterprise Cloud keeps clones and addresses in this log. On other plans, look at when the token was last used.

### Check
- Cancel the token first, and ask questions afterwards. It takes one click.
- List everything the account did since the day of the theft: clones, new keys, new workflows, changed code.
- Look for other tokens and SSH keys on that account, which the thief may have added.

### Normal
A few fetches and pushes a day from each developer. Build servers do the same thing hundreds of times, with a token of their own.

### Stop
- Use the newer kind of token, for named repositories, with an end date.
- Let Git keep it in the system's own store: Git Credential Manager on Windows and macOS.
- In an organisation, forbid the older tokens altogether.

### Find
The plain file | ~/.git-credentials | Any | path | It should not exist.
Which store is in use? | git config --show-origin --get-all credential.helper | Any | command | "store" is the plain file.
GitHub's own program | ~/.config/gh/hosts.yml | Linux | path | Holds a token only if the system had no safe place for it.
In an address | git remote -v | Any | command | People paste tokens into the address itself. Look in every copy of the code.

## source-repositories-containing-secrets
also: hardcoded password, gitleaks, TruffleHog, secret scanning, git history
attack: T1552.001, T1213.003
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: attack-api-key-exposure-and-abuse, attack-cloud-access-key-theft, artefact-git-credential-stores-and-personal-access-tokens, artefact-environment-files-and-application-configuration-secrets
source: GitHub, removing something from history | https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
source: GitHub, stopping a secret on its way in | https://docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection
source: Gitleaks, a scanner | https://github.com/gitleaks/gitleaks
source: MITRE ATT&CK, Code Repositories | https://attack.mitre.org/techniques/T1213/003/

Somebody writes a password into the code "just to test it", and saves. Git never forgets: the next change may take it out, but the old version is still there for anybody who has a copy.

Robots read everything that is made public, and try new keys within minutes. In private code, the same find waits for the first thief who gets in.

### Inside
title: What the history says about one file.
commit {1:9c1f0ab}
Author: j-smith
Date:   {2:Mon Mar 2 09:14:07 2026}
    {3:remove password}
--- a/settings.py
+++ b/settings.py
{4:-DB_PASSWORD = "Winter-Boat-41"}
{5:+DB_PASSWORD = os.environ["DB_PASSWORD"]}

1. The change
Each has a number, and all of them can be brought back.

2. When
The password was in use before this day, and unless somebody changed it, it still is.

3. The message
Thieves search for words like "remove", "oops" and "password". People tell them where to look.

4. The line that was taken out
Here it is, for ever.

5. What replaced it
This is the right way to do it. It came too late for the password above.

### Opened
log: GitHub audit log | in the organisation's settings
action = git.clone ~ repo.access ! Somebody changed who can see the repository.
repo = corp/shop
visibility = private ~ public ! Everything in its history is now open to the world.
actor = j-smith
then: Reading a public repository leaves you no trace at all.

### Check
- Change the password or key. Taking it out of the code is not enough, even if you rewrite the history.
- Find out how long it was there, and whether the repository was ever public or had copies.
- Look for its use from strange addresses, in the log of the service that it opens.

### Normal
Made-up passwords in tests and examples. Scanners raise false alarms about these, and you can teach them which to ignore.

### Stop
- Turn on push protection, which refuses a change that has a known kind of key in it.
- Scan the whole history once, and every change from then on.
- Give developers an easy place for secrets, so that nobody needs to do this.

### Find
Search all of the history | gitleaks git -v | Any | command | Run it inside the repository.
Search for one word | git log -S 'Winter-Boat-41' --all --oneline | Any | command | Shows the changes that added or removed it.
On GitHub | Security, Secret scanning | Any | setting | Lists the keys that it has recognised.

## environment-files-and-application-configuration-secrets
also: .env, web.config, appsettings.json, wp-config.php, connection string
attack: T1552.001, T1190
events: ref-network-telemetry-zeek, ref-linux-auditd-and-linux-auditing
links: attack-path-traversal, attack-file-inclusion, attack-web-shell, artefact-process-memory-and-proc-environment-data
source: Unit 42, theft through open .env files | https://unit42.paloaltonetworks.com/large-scale-cloud-extortion-operation/
source: OWASP, looking after secrets | https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
source: Microsoft, keeping secrets out of the project | https://learn.microsoft.com/en-us/aspnet/core/security/app-secrets
source: MITRE ATT&CK, Credentials In Files | https://attack.mitre.org/techniques/T1552/001/

A program needs to know its database, its mail server and its keys. They are written in a settings file that sits next to it, often one called .env.

If the web server is set up a little wrong, anybody can open that file in a browser. In 2024, one group asked for it at millions of addresses, and used the cloud keys inside to hold companies to ransom.

### Inside
title: A .env file from a web shop. Keys are cut short.
APP_ENV={1:production}
APP_DEBUG={2:true}
APP_KEY={3:base64:kP3x...}
DB_HOST={4:10.0.8.9}
DB_PASSWORD={5:Winter-Boat-41}
AWS_ACCESS_KEY_ID={6:AKIAIOSFODNN7EXAMPLE}

1. Is it real?
Production means real customers.

2. Showing errors
On a live website this prints settings on the error page, for anybody to see.

3. The program's own key
It signs and encrypts cookies. With it, a thief can forge them, and on some systems run commands.

4. Where the database is
An inside address, useful once the thief has a foot in the door.

5. The password for it
Often used in more than one place.

6. A cloud key
AKIA means that it lasts until somebody cancels it. This is what the robots are after.

### Opened
log: Web server access log | on the web server
remote_addr = 198.51.100.40
request = GET /.env HTTP/1.1
status = 404 ~ 200 ! It should be 403 or 404. The file was handed over.
body_bytes_sent = 153 ~ 612
then: Every website on the internet is asked for this file daily. Only the ones that answer 200 matter.

### Check
- Ask for /.env, /.git/config and /web.config on your own websites, from outside.
- If any was given out, change everything that was in it, today.
- Look in CloudTrail for the first use of the cloud key by a stranger.

### Normal
The program reads its settings once, when it starts. Nobody ever asks for them over the web.

### Stop
- Keep the file outside the folder that the web server shows, and block names that begin with a dot.
- Use a role, or a vault, in place of keys in a file.
- Put .env in .gitignore before the first save.

### Find
Common names | .env, .env.production, config.php, wp-config.php, settings.py | Linux | file | Look in /var/www, /srv and /opt.
On Windows | web.config and appsettings.json, below C:\inetpub\ | Windows | path | Look for connectionStrings.
Services on Linux | Environment= and EnvironmentFile= in /etc/systemd/system/*.service | Linux | path | The first can be read by anybody on the server.
Find them all | sudo find / -name '.env*' -type f 2>/dev/null | Linux | command | Then see who can read each one.

## package-registry-credentials
also: .npmrc, PyPI token, .pypirc, NuGet API key, package token, npm publish
attack: T1552.001, T1195.001, T1195.002
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: attack-supply-chain-compromise, attack-ci-cd-secret-leakage, artefact-ci-cd-runner-and-pipeline-secrets
source: npm, its settings file | https://docs.npmjs.com/cli/v11/configuring-npm/npmrc
source: npm, access tokens | https://docs.npmjs.com/about-access-tokens
source: Python, .pypirc | https://packaging.python.org/en/latest/specifications/pypirc/
source: PyPI, publishing without a token | https://docs.pypi.org/trusted-publishers/
source: Unit 42, the worm in npm | https://unit42.paloaltonetworks.com/npm-supply-chain-attack/

Programs are built from thousands of ready-made parts, fetched from places like npm and PyPI. The people who make those parts use a token to publish a new version.

Steal that token, and you can publish a version of your own, which then lands on everybody's computer. In 2025 a worm did this by itself: it stole tokens, published itself with them, and went on to the next victim.

### Inside
title: A file called .npmrc. The token is cut short.
{1:@corp:registry=https://npm.corp.example/}
{2://registry.npmjs.org/}:_authToken={3:npm_4fT9...}
{4:ignore-scripts=true}

1. Where the company's own parts come from
Names that begin with @corp are fetched here and nowhere else. Without this line, a stranger could publish one with the same name.

2. Which website the token is for
npm sends it to this address only.

3. The token
In plain text. Whether it can publish, or only read, does not show from the outside.

4. A good sign
Parts may not run commands of their own while they are being installed. That is how the worm got in.

### Opened
log: The registry's own page for the package | on the website
version = 4.1.0 ~ 4.1.1 ! A version that nobody on the team made.
published by = build-bot ~ j-smith
provenance = built from corp/shop ~ (none) ! Earlier versions came with proof of where they were built. This one has none.
then: The first to notice is often somebody else's scanner. Make sure that such an email reaches you.

### Check
- Compare the list of published versions with your own list of releases.
- Cancel all tokens of that account, and look for new members on the package.
- If a bad version went out, withdraw it, and tell the people who use it.

### Normal
Many reads and few releases. For most packages, a release happens on a working day, from the build server.

### Stop
- Publish from the build server without any token, using trusted publishing.
- Where you need a token, limit it to one package and a short time.
- Insist on a second check for everybody who may publish.

### Find
npm | ~/.npmrc, and .npmrc in the project | Any | path | The second one may have been saved with the code.
Python | ~/.pypirc, and ~/.config/pip/pip.conf | Linux | path | Passwords can also be part of the address in pip.conf.
NuGet | %APPDATA%\NuGet\NuGet.Config | Windows | path | Look for ClearTextPassword.
Which tokens exist | npm token list | Any | command | For your own account.

## docker-configjson-and-registry-credentials
also: .docker/config.json, docker login, imagePullSecrets, credsStore, dockerconfigjson
attack: T1552.001, T1525
events: ref-containers-devsecops-ci-cd-pipeline-telemetry, ref-linux-auditd-and-linux-auditing
links: attack-exposed-container-registries, attack-poisoned-container-images, service-docker-registry, artefact-kubernetes-secrets-objects
source: Docker, docker login | https://docs.docker.com/reference/cli/docker/login/
source: Kubernetes, kinds of Secret | https://kubernetes.io/docs/concepts/configuration/secret/
source: MITRE ATT&CK, Credentials In Files | https://attack.mitre.org/techniques/T1552/001/

When you type docker login, your name and password are saved, so that you need not type them for each image. Unless a safe place has been set up, they go into this file.

A thief can then fetch every private image, with the code and forgotten secrets in them. If the account may also store images, they can swap one for their own, and your servers will run it.

### Inside
title: The file after two logins.
{
  "auths": {
    {1:"registry.corp.example"}: {
      "auth": {2:"YnVpbGQtYm90OldpbnRlci1Cb2F0LTQx"}
    },
    {3:"https://index.docker.io/v1/": }{}
  },
  "credsStore": {4:"desktop"}
}

1. Which registry
One block for each place where somebody signed in.

2. Name and password
Only written another way, and not encrypted. Undo it, and it says "build-bot:Winter-Boat-41".

3. Empty
This one is kept in the safe place, so there is nothing to steal here.

4. The safe place
The name of a helper program: "desktop" for Docker Desktop, "wincred" or "osxkeychain" for the system's own store.

### Opened
log: The registry's access log | on the registry
auth.user.name = build-bot
http.request.remoteaddr = 10.0.9.20:51422 ~ 198.51.100.40:50113 ! The build account, used from outside.
http.request.method = GET ~ PUT ! An image is being stored.
http.request.uri = /v2/shop/manifests/4.1 ~ /v2/shop/manifests/latest

### Check
- Look for images that were stored by that account and did not come from the build server.
- Change the password, and sign in again wherever the account is really needed.
- Compare the numbers of the images that are running now with the ones that you built.

### Normal
The build server signs in and stores a few images a day. Servers and clusters only fetch.

### Stop
- Set up a credential helper on each computer where people type docker login.
- Use one account that can only read, for servers, and another that can store, for the build.
- Run docker logout at the end of each build job.

### Find
Linux and macOS | ~/.docker/config.json | Any | path | Root has one of its own, in /root/.docker/.
Windows | %USERPROFILE%\.docker\config.json | Windows | path | Docker Desktop normally keeps the password elsewhere.
In Kubernetes | kubectl get secrets -A --field-selector type=kubernetes.io/dockerconfigjson | Any | command | The same file, saved as a Secret.
On a worker | /var/lib/kubelet/config.json | Linux | path | If the whole machine signs in, and not each application.

## ci-cd-runner-and-pipeline-secrets
also: GitHub Actions secrets, GitLab CI variables, Jenkins credentials, credentials.xml, self-hosted runner
attack: T1552.001, T1552.007, T1528
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: attack-ci-cd-secret-leakage, attack-supply-chain-compromise, attack-workload-identity-abuse, artefact-package-registry-credentials
source: GitHub, secrets in Actions | https://docs.github.com/en/actions/concepts/security/secrets
source: GitHub, using Actions safely | https://docs.github.com/en/actions/reference/security/secure-use
source: GitLab, variables | https://docs.gitlab.com/ci/variables/
source: Jenkins, credentials | https://www.jenkins.io/doc/book/using/using-credentials/

A build system takes your code, tests it, and puts it on your servers. For that it needs keys to the servers, the cloud and the shops where software is published.

It also runs whatever is written in the code. So anybody who can change one file there may be able to print the keys, and to hide what they did among a thousand ordinary builds.

### Inside
title: Part of a GitHub workflow, with four things worth noticing.
on: {1:pull_request_target}
jobs:
  deploy:
    runs-on: {2:self-hosted}
    steps:
      - uses: {3:someone/setup-tool@v1}
      - run: ./deploy.sh
        env:
          KEY: {4:${{ secrets.DEPLOY_KEY} }}

1. When it runs
This word lets a stranger's suggestion start a job that has access to your secrets. Plain pull_request does not.

2. Where it runs
On a machine of your own, which stays dirty after each job. GitHub's machines are thrown away.

3. A step made by somebody else
v1 can be pointed at new code at any time. A full commit number cannot.

4. A secret
It is handed to the script as a setting. GitHub hides it in the log, but not if the script changes how it is written.

### Opened
log: GitHub audit log | in the organisation's settings
action = workflows.completed_workflow_run
name = Deploy ~ test123 ! A workflow that nobody knows, which ran once and was deleted.
actor = build-bot ~ j-smith
head_branch = main ~ tmp-fix
then: The log says that a job ran, not which secrets it read. Assume all that it could reach.

### Check
- Look for new or changed files in .github/workflows on every branch, deleted ones too.
- Search the job logs for long lines of random-looking letters.
- Change every secret that the job could have read, starting with those for the cloud.

### Normal
The same workflows, after each change, on the main branch. New ones appear with a review.

### Stop
- Use sign-in without a key (OIDC) for the cloud, so that there is nothing to steal.
- Tie secrets to an environment that needs somebody's approval.
- Use fresh machines for each job, and never your own machines for public code.

### Find
GitHub | Settings, Secrets and variables, Actions | Any | setting | Names only. Nobody can read the values again.
A runner of your own | .credentials and .credentials_rsaparams, in the runner's folder | Any | file | With these, somebody can pretend to be the runner.
Jenkins | $JENKINS_HOME/credentials.xml, with secrets/master.key and secrets/hudson.util.Secret | Linux | path | The first is encrypted, and the other two are what opens it.
GitLab's runner | /etc/gitlab-runner/config.toml | Linux | path | Contains the runner's token.

## code-signing-certificates-and-private-keys
also: code signing key, signing certificate, publisher certificate, .pfx, Authenticode, signtool
attack: T1553.002, T1552.004
events: evt-4688, sysmon-7
links: attack-supply-chain-compromise, artefact-ci-cd-runner-and-pipeline-secrets, artefact-ad-cs-ca-private-keys-and-certificates
source: CA/Browser Forum, the rules for signing certificates | https://cabforum.org/working-groups/code-signing/requirements/
source: Microsoft, SignTool | https://learn.microsoft.com/en-us/windows/win32/seccrypto/signtool
source: MITRE ATT&CK, Code Signing | https://attack.mitre.org/techniques/T1553/002/

A signature on a program says who made it, and that nobody has changed it since. Windows, phones and security tools are kinder to programs that have one.

With a stolen key, a thief can put your name on malware. Your customers' computers will trust it, and yours is the name in the newspaper.

### Inside
title: What Windows shows about a signed program.
Signature: {1:Valid}
Signed by: {2:CN=Example Software Ltd, C=GB}
Issued by: {3:Example Code Signing CA}
Serial number: {4:0A3F 91C2 ... 7D10}
Valid until: {5:14 May 2027}
Timestamp: {6:2 March 2026 09:14, Example Timestamping}

1. Is it whole?
Valid means only that nothing has changed since it was signed. It does not mean that the program is good.

2. Whose name is on it
A real company, checked by the one below. If the key was stolen, the name is still theirs.

3. Who checked them
A certificate authority that Windows trusts.

4. The certificate's own number
Block this number, and you block everything that was signed with it. The name is less useful, since it can appear on more than one certificate.

5. When it ends
Certificates for signing used to last three years. Now they last a little over one.

6. When it was signed
Because of this the program stays valid after the certificate has ended.

### Opened
log: Security log, event 4688 | on the build server
New Process Name = C:\Program Files (x86)\Windows Kits\10\bin\x64\signtool.exe
Process Command Line = signtool sign /fd SHA256 /tr http://timestamp.example /td SHA256 /n "Example Software Ltd" shop-4.1.exe ~ signtool sign /fd SHA256 /n "Example Software Ltd" update.dll ! Not one of your files, and no timestamp.
Account Name = svc_build ~ j.smith
then: If the key itself was copied, the signing happens on a computer that you will never see.

### Check
- Compare the list of signatures that your signing service made with the list of your releases.
- Search VirusTotal, or ask your security company, for files that carry your certificate's number.
- Ask the authority to cancel the certificate, with a date from before the theft.

### Normal
A few signatures for each release, by one account, on one machine, on working days.

### Stop
- Keep the key in a hardware module or a signing service. Since June 2023, public certificates must have one.
- Let a person approve each signature that goes to customers.
- Find and delete old .pfx files. They were once an ordinary thing to have on a build server.

### Find
Files with a key in them | Get-ChildItem C:\ -Recurse -Include *.pfx,*.p12,*.pvk -ErrorAction SilentlyContinue | Windows | command | Look on build servers and on shared folders.
Installed certificates | Get-ChildItem Cert:\ -Recurse -CodeSigningCert | Windows | command | HasPrivateKey says whether the key is here as well.
Who signed a file | Get-AuthenticodeSignature .\update.dll \| Format-List | Windows | command | Shows the name, the number and the state.

## terraform-state-files
also: terraform.tfstate, tfstate, OpenTofu, remote state, infrastructure as code
attack: T1552.001, T1530
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: attack-exposed-object-storage, attack-cloud-access-key-theft, artefact-source-repositories-containing-secrets, artefact-database-backups-and-dumps
source: HashiCorp, sensitive data | https://developer.hashicorp.com/terraform/language/manage-sensitive-data
source: HashiCorp, what state is for | https://developer.hashicorp.com/terraform/language/state
source: HashiCorp, keeping state in S3 | https://developer.hashicorp.com/terraform/language/backend/s3
source: MITRE ATT&CK, Data from Cloud Storage | https://attack.mitre.org/techniques/T1530/

Terraform builds servers and networks from a written plan. To know what it has already built, it writes all of it down in one file, the state.

That includes every password that it set, in plain text, even those you marked as sensitive. The same file is a complete list of what you have in the cloud, and where.

### Inside
title: One entry in the file.
"type": {1:"aws_db_instance"},
"name": {2:"shop"},
"attributes": {
  "endpoint": {3:"shop.c1xyz.eu-west-2.rds.amazonaws.com:3306"},
  "username": "admin",
  "password": {4:"Winter-Boat-41"},
  "publicly_accessible": {5:true}
}

1. What it is
A database, run by AWS.

2. Its name in the plan
A thief reads the names to learn what matters.

3. The address
Ready to be used.

4. The password
Terraform hides it on your screen, and not in here.

5. Can anybody reach it?
True means that the address answers from the internet. With the password above, that is all it takes.

### Opened
log: AWS CloudTrail | in the cloud account
eventName = GetObject
requestParameters.key = prod/terraform.tfstate
userIdentity.arn = arn:aws:sts::111122223333:assumed-role/terraform/build ~ arn:aws:sts::111122223333:assumed-role/ReportsRole/x ! Only the build should ever read it.
sourceIPAddress = 192.0.2.44 ~ 198.51.100.91
then: You need data events for this bucket, and they are off at first.

### Check
- List everybody who may read the bucket, by way of every role and group.
- Search your code for files ending in .tfstate. They are often saved by accident.
- If it leaked, change every password in it. Terraform can set new ones for you.

### Normal
One read and one write for each run of the build, with a lock that keeps two from running at once.

### Stop
- Keep state in a store that encrypts it, keeps old versions, and lets almost nobody in.
- Use ephemeral values and write-only arguments for passwords, which newer versions do not write down.
- Let the database make its own password and put it in a vault.

### Find
On a laptop | terraform.tfstate and terraform.tfstate.backup, in the project's folder | Any | file | They should not be there if you use a shared store.
Where the shared one is | .terraform/terraform.tfstate | Any | file | A small file with the bucket's name, and sometimes keys.
What is in it | terraform show -json | Any | command | Prints the secrets as well, so mind who is watching.

## vault-tokens-and-response-wrapping-tokens
also: Vault token, wrapping token, VAULT_TOKEN, .vault-token, hvs., AppRole
attack: T1528, T1555, T1552.001
events: ref-containers-devsecops-ci-cd-pipeline-telemetry
links: attack-secrets-manager-theft, service-hashicorp-vault, artefact-process-memory-and-proc-environment-data
source: HashiCorp, tokens | https://developer.hashicorp.com/vault/docs/concepts/tokens
source: HashiCorp, response wrapping | https://developer.hashicorp.com/vault/docs/concepts/response-wrapping
source: HashiCorp, what an audit line holds | https://developer.hashicorp.com/vault/docs/audit/schema

Vault keeps secrets, and a token is what you show it to get one. You are given a token when you sign in, and it stops working after a while.

A wrapping token is a sealed envelope. It can be opened once, so if you find it already open, you know that somebody else has read what was in it.

### Inside
title: What Vault says about one token.
display_name    {1:token-j.smith}
id              {2:hvs.CAES...}
policies        {3:[default shop-read]}
ttl             {4:7h41m}
num_uses        {5:0}
orphan          {6:false}

1. Whose it is
Made from the way that the person or program signed in.

2. The token
hvs. at the front is a service token. Scanners look for these four characters.

3. What it opens
"root" in this place means everything, and it need never end.

4. How long it has left
A thief can make it last longer by renewing it, up to a limit.

5. How often it may be used
0 means as often as you like. An envelope has 1 here.

6. Does it have a parent?
Cancel the parent, and all its children stop too. An orphan carries on.

### Opened
log: Vault audit log | on the Vault server
request.path = secret/data/shop/db ~ sys/wrapping/unwrap
error = (none) ~ wrapping token is not valid or does not exist ! The envelope was already open. If your program did not do that, somebody was faster.
auth.display_name = token-j.smith
request.remote_address = 10.0.8.3 ~ 10.0.4.12

### Check
- Cancel the token, and everything that was made with it, with one command.
- List the paths that it read, from the audit log, and change those secrets.
- Treat a failed envelope as a break-in until you know why.

### Normal
Programs renew the same token for days. People get a new one each morning.

### Stop
- Make tokens short, and for one job.
- Send first secrets to new machines in an envelope, and raise an alarm when one cannot be opened.
- Never put a token into a script or a chat.

### Find
Left by the command line | ~/.vault-token | Any | path | Plain text.
In a program's settings | VAULT_TOKEN | Any | setting | See the page on /proc for how it can be read.
Look at one | vault token lookup | Any | command | Shows your own. Add an accessor to look at another.
Cancel one | vault token revoke -accessor <accessor> | Any | command | Works without knowing the token itself.
