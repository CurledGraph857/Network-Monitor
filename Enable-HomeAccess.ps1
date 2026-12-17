#Requires -RunAsAdministrator
param([Parameter(Mandatory)][ipaddress]$Address)
$ErrorActionPreference = 'Stop'
$program = (Resolve-Path (Join-Path $PSScriptRoot 'bin\Debug\net10.0\Network Monitor.exe')).Path
$ip = Get-NetIPAddress -IPAddress $Address.IPAddressToString -AddressFamily IPv4
if ($ip.PrefixLength -ne 24) { throw "Review firewall scope manually for networks other than /24." }
$octets = $Address.GetAddressBytes()
$octets[3] = 0
$subnet = [ipaddress]::new($octets).IPAddressToString + "/24"
New-NetFirewallRule -Name 'NetworkMonitor-Home-5054' -DisplayName 'Network Monitor home HTTPS' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5054 -Program $program -InterfaceAlias $ip.InterfaceAlias -LocalAddress $Address.IPAddressToString -RemoteAddress $subnet -EdgeTraversalPolicy Block
