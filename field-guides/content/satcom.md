# SatComs: Starlink and satellite links

A visual reference for satellite internet, on cases and in network design: how Starlink and its alternatives carry traffic, what that does to the addresses in your logs, and how to put a satellite link behind a real firewall. Every IP, site and hostname below is a placeholder.

## Orbits at a glance

```orbits
Starlink :: 480 :: 25 to 60 ms
O3b mPOWER :: 8063 :: under 150 ms
Geostationary :: 35786 :: about 600 ms
```

**Read:** a ping goes up and down twice: once to ask, once to answer. Light alone needs 477 ms to do that from geostationary orbit, so no upgrade will ever make it quick. From Starlink's height it needs 6 ms, and the rest is the network on the ground.

| Orbit | Height | Round trip | Examples | What it means for you |
| --- | --- | --- | --- | --- |
| Low (LEO) | 350 to 1,200 km | 25 to 60 ms on land, 100 ms or more far from a ground station | Starlink, Eutelsat OneWeb, Amazon Leo (once called Kuiper) | Feels like broadband. The satellites move, so the link changes satellite all the time |
| Medium (MEO) | About 8,000 km | Under 150 ms | SES O3b mPOWER | High speed for remote sites and ships |
| Geostationary (GEO) | 35,786 km | About 600 ms | Viasat and Inmarsat, HughesNet, most VSAT | Dish points at one spot. Slow round trip, so TCP accelerators sit in the path |

Iridium is in low orbit too, at 780 km, but it is not broadband: 704 kbps down at best, for phones, tracking and backup.

See them all moving on [Space desk](/space-desk/), a live globe with the security stories of twelve satellites.

```terms
Bands :: L-band (1 to 2 GHz) gets through rain with a small antenna, but is slow: Iridium, Inmarsat BGAN. Ku and Ka (about 11 to 14 and 18 to 30 GHz here) are fast, and fade in heavy rain.
User terminal :: The customer's antenna. Starlink's is an electronically steered phased array ("the dish").
Gateway / teleport :: The ground station linking satellites to terrestrial fibre.
PoP :: Point of presence: where your traffic actually reaches the internet, often hundreds of km from the dish.
Inter-satellite links :: Lasers between Starlink satellites, so traffic can cross oceans with no nearby gateway.
Obstruction :: Anything (trees, masts, superstructure) blocking the dish's view. Causes short outages.
Handover :: Moving to another satellite. Starlink plans its links again every 15 seconds, and latency can jump each time.
VSAT :: Very small aperture terminal: a small dish for a GEO satellite, common on ships, rigs and remote sites.
```

## Starlink end to end

```layers
In space :: Satellite[compute]{satellite}, Next satellite[compute]{satellite}
On the ground :: Dish[compute]{dish}, Gateway[network]{tower}
Networks :: Laptop[user]{laptop}, Starlink router[network]{router}, PoP[network]{globe}, Internet[external]
Laptop -> Starlink router: Wi-Fi
Starlink router -> Dish: cable
Dish -> Satellite: Ku-band
Satellite -> Next satellite: laser, if no gateway is in view
Next satellite -> Gateway: Ka-band
Gateway -> PoP: fibre
PoP -> Internet
```

**Read:** your traffic joins the internet at the PoP, not at the dish. That is the address and the place a website sees.

```terms
Starlink router :: Wi-Fi, NAT and DHCP for the LAN, usually `192.168.1.0/24`. Set up only in the Starlink app: no admin page, no port forwarding and no firewall rules.
Bypass mode :: Turns the Starlink router into a plain bridge, so your own firewall takes the WAN directly. Only a factory reset turns it back.
Dish management IP :: `192.168.100.1`, reachable from the LAN. A status page, and a gRPC API on TCP 9200 with no login. It can reboot or stow the dish. It stopped giving out the dish's location on most plans in May 2026.
Starlink account :: The web and app account that controls the service: plan, location, router settings. Sign-in codes go to its email address, so protect that mailbox, and add passkeys.
Roam plan :: For personal travel. The terminal reports its location to SpaceX, and time abroad is limited.
Business / Global Business plans :: Called Local Priority and Global Priority until December 2026. First in the queue, with a public IPv4 option. Business covers one country, inland. Global Business covers the world and the sea.
```

## Addresses: what CGNAT does

Unless you ask for a public address, Starlink gives your router a carrier-grade NAT (CGNAT) one. Your IPv4 traffic is translated twice before it reaches the internet.

```sequence
Laptop[user]{laptop} -> Your router[network]{router}: src 192.168.1.20 (your LAN)
Your router -> Starlink CGNAT[network]{globe}: src 100.64.12.34 (CGNAT range 100.64.0.0/10)
Starlink CGNAT -> Website[external]{cloud}: src 203.0.113.7:41522 (public, shared)
Website --> Starlink CGNAT: Reply to 203.0.113.7:41522
Starlink CGNAT --> Your router: Reply to 100.64.12.34
note: Nothing on the internet can start an IPv4 connection to you
```

```terms
`100.64.0.0/10` :: Shared address space for CGNAT (RFC 6598). On your firewall's WAN, it means "you are behind carrier NAT".
Shared public IP :: Many customers leave from the same public IP. IP blocklists and reputation catch the innocent too.
IPv6 :: Every plan also gets a public IPv6 prefix, a /56. There is no NAT to hide behind, so your own firewall must deny inbound IPv6.
Public IPv4 option :: On the Business plans, set in the account. Needed for inbound services without a tunnel. It is not fixed: moving the dish or a software update can change it.
Blocked ports :: Starlink stops outbound mail (port 25) and SMB (TCP 445) for everybody, and NetBIOS (135 to 139) both ways.
```

### Reverse DNS anatomy

```anatomy
customer :: a customer's address
.
lndngbr1 :: PoP: London, GB, site 1
.isp.starlink.com :: Starlink's customer domain
```

**Read:** older logs show the same names under `.pop.starlinkisp.net`.

### Where in the world is that address?

Two public records can place a Starlink address, and neither is where the dish is.

| Look at | It tells you | Dish in Iceland | Dish in Ghana |
| --- | --- | --- | --- |
| Reverse DNS | The PoP the traffic left from | London | Lagos |
| Starlink's own [address list](https://geoip.starlinkisp.net/feed.csv) | The country or city the block serves | Iceland | Ghana |

**Read:** IP location services that ignore Starlink's list show the PoP instead, so one user can appear in two countries at once. A ship in the North Sea can appear in London, Frankfurt or Stockholm as it moves.

## Investigating a satellite source

| You see | It means |
| --- | --- |
| ASN 14593 (SPACEX-STARLINK) | Starlink |
| ASN 7155 (Viasat) | Viasat GEO, including some in-flight Wi-Fi |
| ASN 6621 (Hughes Network Systems) | HughesNet GEO |
| "Impossible travel" from a satellite ASN | Usually the PoP, not travel. Check the reverse DNS, then ask where the user is |
| Same public IP across unrelated users | CGNAT. Blocking it blocks them all |
| Attribution request to the provider | They need the public IP, **source port** and exact timestamp to find a CGNAT customer |
| Sign-ins from Starlink for office-only staff | A home or travel connection, a dish nobody approved, or somebody else with the password. Ask before assuming |
| Mail (TCP 25) or SMB (TCP 445) straight from a Starlink IPv4 address | Should not happen: Starlink blocks both on the way out. Check how the address was attributed |

### Hunt: sign-ins over Starlink (Entra ID)

```kql
SigninLogs
| where TimeGenerated > ago(30d)
| where AutonomousSystemNumber == "14593"
| summarize SignIns = count(), Ips = dcount(IPAddress),
    Countries = make_set(tostring(LocationDetails.countryOrRegion), 10)
    by UserPrincipalName
| order by SignIns desc
```

**Tune:** `AutonomousSystemNumber` is text in this table, so keep the quotes.

### Hunt: sign-ins over Starlink (Okta System Log)

```text
securityContext.asNumber eq 14593 and eventType eq "user.session.start"
```

### Hunt: Starlink sources in SecOps

```udm
principal.ip_geo_artifact.network.asn = "14593"
$user = principal.user.userid
match:
  $user
outcome:
  $events = count(metadata.id)
  $ips = array_distinct(principal.ip)
order:
  $events desc
```

**Tune:** check the enrichment field in the UDM viewer first. ASN fields only exist where geo enrichment has run.

## A complex site behind a firewall

A remote site, vessel or branch with Starlink as the primary link, cellular as the second, and GEO VSAT as the last resort, all behind one edge firewall.

```flow
Dish (bypass)[compute]{dish} --WAN1--> Edge firewall[security]{firewall} --trunk--> Core switch[network]{switch} --VLANs--> Office, OT, guest[app]
5G router[network]{tower} --WAN2--> Edge firewall[security]{firewall} --tunnel--> HQ or SASE[external]{cloud}
GEO VSAT modem[network]{satellite} --WAN3 backup--> Edge firewall[security]{firewall}
```

```terms
SD-WAN steering :: Picks a WAN per application by latency, jitter and loss. Voice prefers Starlink, bulk sync waits.
Health checks :: Probes per WAN. Ask for several failures in a row, or Starlink's short drops will make the link flap.
Session stickiness :: Keeps a flow on one WAN. Moving an established session changes its public IP and breaks it.
Segmentation :: Corporate, OT and guest on separate VLANs and zones. Guest traffic can leave locally; OT never should.
Local breakout vs backhaul :: Send SaaS straight out (faster) or through HQ or SASE (inspected). Decide per zone.
```

### Firewall checklist

| Rule | Why |
| --- | --- |
| WAN1 on DHCP, expect an address in `100.64.0.0/10` | Starlink CGNAT. Leases last 5 minutes, so don't hard-code it or alert on renewals |
| Static route `192.168.100.1/32` via WAN1, admin VLAN only | Dish stats from your network without exposing them |
| Deny all other LAN access to `192.168.100.1` | The dish API has no login: anyone on the LAN can read it, or reboot or stow the dish |
| Default deny inbound IPv6 on every WAN | Starlink's IPv6 addresses are public, with no NAT in front |
| Force internal DNS; block outbound DNS and known DoH elsewhere | Keeps DNS logging and filtering when the link changes |
| Clamp TCP MSS on tunnels (about 1360) | Avoids fragmentation and stalls over IPsec |
| Buffer logs locally, ship over the tunnel | You keep evidence through outages |
| Separate rule sets per WAN for guest traffic | Crew or guest browsing never touches the corporate tunnel |

## A global organisation on Starlink

How a company with offices, field teams, vehicles and vessels across several continents runs Starlink without losing control: every terminal is only transport, and security happens at a small number of central firewalls and SASE points of presence.

### The whole picture

```layers
People and sites :: Field engineer[user]{laptop}, Pop-up site[app]{building}, Branch office[app]{building}, Vessel[app]{ship}
Terminals :: Starlink Mini[compute]{dish}, Travel firewall[security]{firewall}, Branch firewall[security]{firewall}, Ship firewall[security]{firewall}
Transport :: Starlink network[network]{satellite}, Starlink PoPs[network]{globe}, 5G / LTE backup[network]{tower}
Security edge :: SASE / ZTNA PoPs[security]{shield}, Regional hub firewalls[security]{firewall}
Core :: SaaS and cloud[external]{cloud}, Data centre apps[compute]{server}, SOC and SIEM[mgmt]{radar}
Field engineer -> Starlink Mini: Wi-Fi + ZTNA agent
Pop-up site -> Travel firewall
Branch office -> Branch firewall
Vessel -> Ship firewall
Travel firewall -> Starlink Mini: WAN
Starlink Mini -> Starlink network
Branch firewall -> Starlink network
Ship firewall -> Starlink network
Branch firewall -> 5G / LTE backup: failover
Starlink network -> Starlink PoPs
Starlink PoPs -> SASE / ZTNA PoPs: agent tunnels
Starlink PoPs -> Regional hub firewalls: IPsec
5G / LTE backup -> Regional hub firewalls
SASE / ZTNA PoPs -> SaaS and cloud
Regional hub firewalls -> Data centre apps
Regional hub firewalls -> SOC and SIEM: logs
SASE / ZTNA PoPs -> SOC and SIEM: logs
```

**Read:** the Starlink layer carries traffic but enforces nothing. Policy, inspection and logging live in the security edge, so a terminal in Kenya and one in Norway get the same rules.

### Deployment patterns

| Pattern | Kit | Security comes from | Fits |
| --- | --- | --- | --- |
| Agent only | Starlink Mini + laptop | ZTNA / SASE agent on the device | One person, short trips, field engineers |
| Travel kit | Mini + small managed firewall | Firewall builds an IPsec or SD-WAN tunnel to the nearest hub | Pop-up sites, vehicles, small teams |
| Fixed site | Standard or business kit in bypass + edge firewall pair | SD-WAN to two hubs, 5G backup, local segmentation | Branches, depots, remote plants |
| Vessel | High-performance kit on a Global Business plan + ship firewall, GEO or L-band backup | Same as a fixed site, plus OT isolation | Fleets, rigs |

```terms
Starlink Mini :: A laptop-sized terminal with the Wi-Fi router built in. Runs from 12 to 48 V DC, or a 100 W USB-C supply with Starlink's own cable.
Travel firewall :: A small managed firewall that takes the Mini as its WAN, so team devices never join the Mini's own Wi-Fi.
Regional hub :: A firewall cluster in each region (EMEA, AMER, APAC) that terminates site tunnels and does inspection.
SASE PoP :: The security provider's nearest point of presence. Agents and branch connectors tunnel to it.
Central firewall manager :: One console that pushes the same policy objects and rules to every hub and site firewall.
Fleet portal :: The Starlink business account view of every terminal: status, plan, location, and who can change them.
```

### A field engineer's request, hop by hop

```sequence
Laptop[user]{laptop} -> Starlink Mini[compute]{dish}: Wi-Fi, DHCP 192.168.1.x
Starlink Mini -> Starlink PoP[network]{globe}: Across the constellation, CGNAT to a shared public IP
Starlink PoP -> SASE PoP[security]{shield}: ZTNA tunnel from the laptop's agent
SASE PoP -> SASE PoP: Checks identity, device and policy
SASE PoP -> App[external]{cloud}: Allowed request, from your fixed egress IP
note: "Nearest" SASE PoP means nearest to the Starlink PoP, not to the engineer
```

### Central firewalls: hub and spoke

```layers
Management :: Starlink fleet portal[mgmt]{dish}, Central firewall manager[mgmt]{app}, SIEM[mgmt]{radar}
Hubs :: EMEA hub[security]{firewall}, AMER hub[security]{firewall}, APAC hub[security]{firewall}
Spokes :: Sites and vessels[security]{firewall}, Travel kits[security]{firewall}, Branches[security]{firewall}
Central firewall manager --> EMEA hub: policy
Central firewall manager --> AMER hub: policy
Central firewall manager --> APAC hub: policy
Sites and vessels -> EMEA hub: IPsec
Travel kits -> AMER hub: IPsec
Branches -> APAC hub: IPsec
APAC hub -> SIEM: logs (every hub)
```

**Read:** dashed lines are the control plane (policy pushed from one place); solid lines carry traffic or logs.

**Tune:** spokes connect to two hubs (primary and secondary) through SD-WAN, so a hub outage or a PoP change only moves traffic, not breaks it.

### Picking the hub for each terminal

```flow
Terminal in Ghana[compute]{dish} --exits at--> Starlink PoP Lagos[network]{globe} --closest--> EMEA hub[security]{firewall}
Vessel off Chile[compute]{ship} --exits at--> Starlink PoP Santiago[network]{globe} --closest--> AMER hub[security]{firewall}
```

**Read:** choose hubs by where the Starlink PoP is, not where the user is. Latency is dish to PoP to hub, and the PoP can change as a vehicle or ship moves.

### Rules for a global estate

| Decision | Do |
| --- | --- |
| Allowlisting | Never allowlist Starlink IPs: they are shared and change. Allowlist your hub and SASE egress IPs in SaaS and conditional access |
| Egress | Send all corporate traffic through hubs or SASE so every app sees the same egress IPs. Only guest traffic breaks out locally |
| Identity | Policy follows the user and device (ZTNA posture), not the network they're on |
| Inventory | Record every terminal: kit serial, Starlink account, assigned user or site, plan, country. Tie it to the CMDB |
| Account | One business account (or a few by region), admin roles, passkeys, alerts on plan, location and router changes |
| Country rules | Starlink is not licensed everywhere, and some countries ban terminals outright. Business plans also limit time abroad to 30 days at once. Check before you ship a Mini |
| Physical | Minis are small, valuable and portable. Asset-tag them, and plan for theft |
| Monitoring | Terminal status and obstruction into the NOC; tunnel status from the hubs; sign-in ASN in the SIEM |
| Updates | Starlink updates the terminal itself and reboots it at about 3 am local time. Business accounts can put that off for up to three days |
| Trust | Treat the satellite link as an untrusted network: everything rides an encrypted tunnel |

## VPNs through CGNAT

### Site-to-site IPsec from behind Starlink

```sequence
Site firewall[security]{firewall} -> Starlink CGNAT[network]{globe}: IKE_SA_INIT, UDP 500
Starlink CGNAT -> HQ firewall[security]{firewall}: Arrives from 203.0.113.7, random port
HQ firewall --> Site firewall: Reply. The NAT check shows a NAT in the way
Site firewall -> HQ firewall: IKE_AUTH and ESP inside UDP 4500 (NAT-T)
Site firewall -> HQ firewall: A keepalive every 20 s holds the NAT mapping open
note: Only the site can bring the tunnel up. HQ must accept a dynamic peer
```

| Setting | Use |
| --- | --- |
| IKEv2 with NAT-T | Required: ESP has no ports, so CGNAT can't carry it on its own |
| Peer identity by FQDN or certificate, not IP | The site's public IP changes |
| HQ as responder only, with a dynamic peer | HQ can't reach the site through CGNAT |
| DPD and NAT keepalives on | Recovers after handovers and outages |
| Route-based tunnel, with SD-WAN over several WANs | The tunnel follows the best link |

**Read:** both ends hash the addresses they see (IKEv2's `NAT_DETECTION_SOURCE_IP` and `NAT_DETECTION_DESTINATION_IP`). If the hashes differ, something in between changed an address, and they move to UDP 4500.

**Tune:** for inbound access to a site (remote support, OT vendors) use outbound-only connectors: SASE or ZTNA agents, or a hub VPN. Avoid opening ports.

## GEO and VSAT gotchas

```sequence
Laptop[user]{laptop} -> PEP at the terminal[network]{router}: TCP handshake (answered locally)
PEP at the terminal -> PEP at the hub[network]{server}: Optimised satellite protocol
PEP at the hub -> Server[external]{cloud}: Real TCP connection
note: Encrypted VPNs hide TCP, so the PEP can't help: IPsec over GEO is slow
```

| Gotcha | Effect |
| --- | --- |
| 600 ms round trip | Chatty protocols (SMB, RDP over TCP, some SaaS) feel broken |
| PEP / TCP acceleration | Splits TCP: speeds up plain TLS sessions, does nothing for IPsec or QUIC |
| Rain fade (Ku / Ka) | Drops throughput or the link in heavy rain. L-band backup survives |
| Shared, contended capacity | Busy-hour slowdowns. QoS at the edge matters more than raw speed |
| Metered data on L-band | A misbehaving update can cost real money. Block bulk traffic on that WAN |

**Watch for:** the modem is a computer on your network that somebody else manages. In February 2022 attackers used that route to wipe tens of thousands of Viasat modems across Europe: [the KA-SAT story](/space-desk/#ka-sat).

## Maritime and remote operations

```flow
Bridge and OT systems[mgmt]{ship} --isolated--> OT firewall[security]{firewall} --vendor ZTNA only--> Shore support[external]{building}
Crew Wi-Fi[user]{phone} --guest VLAN--> Edge firewall[security]{firewall} --local breakout--> Starlink[compute]{satellite}
Corporate VLAN[app]{laptop} --> Edge firewall[security]{firewall} --IPsec--> Shore office[external]{building}
```

```terms
IACS UR E26 / E27 :: Classification societies' cyber rules for ships contracted on or after 1 July 2024: network segmentation, asset inventories, secure remote access.
Fleet Xpress / Certus :: Inmarsat Ka-band GEO with L-band backup, and Iridium L-band LEO. Common backup links alongside Starlink.
GNSS dependency :: Starlink terminals need satellite positioning. GPS jamming or spoofing can degrade service, and it shows in navigation systems too.
Crew welfare network :: Treat it as untrusted. It shares the dish, not the network.
```

## Watch for

| Signal | Why |
| --- | --- |
| A Starlink kit at a corporate site that nobody ordered | Shadow IT bypassing your firewall and logging |
| Endpoints whose gateway is `192.168.1.1` with "STARLINK" Wi-Fi | Directly on an unmanaged Starlink router |
| LAN hosts talking to `192.168.100.1` | Dish API access: monitoring tools, or someone probing |
| Starlink account changes (plan, location, router settings) | Account takeover can take a site offline |
| Inbound IPv6 accepted on a satellite WAN | Firewall gap that CGNAT on IPv4 was hiding |
| Repeated failover flaps in SD-WAN logs | Obstruction or bad health-check tuning: sessions keep breaking |
