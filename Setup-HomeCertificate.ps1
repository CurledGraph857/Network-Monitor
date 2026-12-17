using namespace System.Security.Cryptography
using namespace System.Security.Cryptography.X509Certificates
#Requires -Version 7.4
param([Parameter(Mandatory)][ipaddress]$Address)
$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'NetworkMonitor'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$rootKey = [RSA]::Create(3072)
$key = [RSA]::Create(2048)
$store = [X509Store]::new('My','CurrentUser')
try {
    $start = [DateTimeOffset]::UtcNow.AddMinutes(-10)
    $ca = [CertificateRequest]::new('CN=Network Monitor Home ' + [guid]::NewGuid().ToString('N').Substring(0,8), $rootKey, [HashAlgorithmName]::SHA256, [RSASignaturePadding]::Pkcs1)
    $ca.CertificateExtensions.Add([X509BasicConstraintsExtension]::new($true,$true,0,$true))
    $ca.CertificateExtensions.Add([X509KeyUsageExtension]::new([X509KeyUsageFlags]::KeyCertSign,$true))
    $ca.CertificateExtensions.Add([X509SubjectKeyIdentifierExtension]::new($ca.PublicKey,$false))
    $root = $ca.CreateSelfSigned($start,$start.AddYears(2))
    $request = [CertificateRequest]::new("CN=$Address", $key, [HashAlgorithmName]::SHA256, [RSASignaturePadding]::Pkcs1)
    $san = [SubjectAlternativeNameBuilder]::new()
    $san.AddIpAddress($Address)
    $request.CertificateExtensions.Add($san.Build())
    $request.CertificateExtensions.Add([X509BasicConstraintsExtension]::new($false,$false,0,$true))
    $request.CertificateExtensions.Add([X509KeyUsageExtension]::new([X509KeyUsageFlags]::DigitalSignature,$true))
    $usage = [OidCollection]::new()
    [void]$usage.Add([Oid]::new('1.3.6.1.5.5.7.3.1'))
    $request.CertificateExtensions.Add([X509EnhancedKeyUsageExtension]::new($usage,$false))
    $leaf = $request.Create($root,$start,$start.AddDays(180),[RandomNumberGenerator]::GetBytes(16))
    $server = [RSACertificateExtensions]::CopyWithPrivateKey($leaf,$key)
    $bytes = $server.Export([X509ContentType]::Pfx)
    $saved = [X509Certificate2]::new($bytes,'',[X509KeyStorageFlags]'PersistKeySet,UserKeySet')
    $store.Open([OpenFlags]::ReadWrite)
    $store.Add($saved)
    $certFile = Join-Path $folder 'NetworkMonitor-Home.cer'
    [IO.File]::WriteAllBytes($certFile,$root.RawData)
    [IO.File]::WriteAllText((Join-Path $folder 'server.txt'),$saved.Thumbprint)
    Get-FileHash $certFile | Format-List Path,Hash
    $saved.NotAfter
} finally {
    $store.Dispose()
    if ($root) { $root.Dispose() }
    $rootKey.Dispose()
    $key.Dispose()
}
