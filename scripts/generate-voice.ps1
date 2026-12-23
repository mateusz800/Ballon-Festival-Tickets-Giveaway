param(
  [string]$VoiceName = 'Microsoft Paulina Desktop',
  [string]$Rate = '-8%',
  [string]$Pitch = '+8%',
  [string]$Only = '*'
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$outputDir = Join-Path $root 'public\voice'
$workDir = Join-Path ([IO.Path]::GetTempPath()) ('balloon-voice-' + [guid]::NewGuid())
New-Item -ItemType Directory -Force $outputDir, $workDir | Out-Null

Add-Type -AssemblyName System.Speech, System.Runtime.WindowsRuntime
Add-Type -TypeDefinition @'
using System;
using System.IO;
public static class VoiceWave {
  const int HeaderBytes = 44;
  const int SilenceLevel = 260;
  const double PeakTarget = 0.89 * short.MaxValue;
  public static double TrimAndNormalize(byte[] pcm, int sampleRate, string path) {
    int count = pcm.Length / 2;
    short[] samples = new short[count];
    Buffer.BlockCopy(pcm, 0, samples, 0, count * 2);
    int first = 0, last = count - 1, peak = 1;
    while (first < last && Math.Abs((int)samples[first]) < SilenceLevel) first++;
    while (last > first && Math.Abs((int)samples[last]) < SilenceLevel) last--;
    first = Math.Max(0, first - sampleRate / 50);
    last = Math.Min(count - 1, last + sampleRate / 12);
    for (int i = first; i <= last; i++) peak = Math.Max(peak, Math.Abs((int)samples[i]));
    int bytes = (last - first + 1) * 2;
    using (var w = new BinaryWriter(File.Create(path))) {
      w.Write("RIFF".ToCharArray()); w.Write(HeaderBytes - 8 + bytes); w.Write("WAVEfmt ".ToCharArray());
      w.Write(16); w.Write((short)1); w.Write((short)1); w.Write(sampleRate); w.Write(sampleRate * 2);
      w.Write((short)2); w.Write((short)16); w.Write("data".ToCharArray()); w.Write(bytes);
      for (int i = first; i <= last; i++) w.Write((short)(samples[i] * PeakTarget / peak));
    }
    return bytes / 2.0 / sampleRate;
  }
}
'@

[Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.StorageFolder, Windows.Storage, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.Transcoding.PrepareTranscodeResult, Windows.Media.Transcoding, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime] | Out-Null

$asTaskMethods = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$operationAsTask = $asTaskMethods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$progressAsTask = $asTaskMethods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' } | Select-Object -First 1

function Wait-Operation($operation, [type]$resultType) {
  $task = $operationAsTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
  $task.GetAwaiter().GetResult()
}

function Convert-ToMp3([string]$wavPath, [string]$name) {
  $source = Wait-Operation ([Windows.Storage.StorageFile]::GetFileFromPathAsync($wavPath)) ([Windows.Storage.StorageFile])
  $folder = Wait-Operation ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($outputDir)) ([Windows.Storage.StorageFolder])
  $target = Wait-Operation ($folder.CreateFileAsync("$name.mp3", [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $encoding = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
  $encoding.Audio.ChannelCount = 1
  $encoding.Audio.Bitrate = 64000
  $transcoder = New-Object Windows.Media.Transcoding.MediaTranscoder
  $prepared = Wait-Operation ($transcoder.PrepareFileTranscodeAsync($source, $target, $encoding)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $prepared.CanTranscode) { throw "Cannot encode ${name}: $($prepared.FailureReason)" }
  $progressAsTask.MakeGenericMethod([double]).Invoke($null, @($prepared.TranscodeAsync())).GetAwaiter().GetResult() | Out-Null
}

$sampleRate = 22050
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo($sampleRate, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$synthesizer = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synthesizer.SelectVoice($VoiceName)

$lines = Get-Content (Join-Path $root 'src\narration\lines.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$clips = [ordered]@{}
$lines.story | ForEach-Object { $clips[$_.id] = $_.text }
$clips[$lines.finale.id] = $lines.finale.text
$lines.prompts.PSObject.Properties | ForEach-Object { $clips["prompt-$($_.Name)"] = $_.Value }
$lines.names.PSObject.Properties | ForEach-Object { $clips["name-$($_.Name)"] = $_.Value }

foreach ($id in $clips.Keys | Where-Object { $_ -like $Only }) {
  $text = [Security.SecurityElement]::Escape($clips[$id])
  $ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='pl-PL'><prosody rate='$Rate' pitch='$Pitch'>$text</prosody></speak>"
  $stream = New-Object IO.MemoryStream
  $synthesizer.SetOutputToAudioStream($stream, $format)
  $synthesizer.SpeakSsml($ssml)
  $synthesizer.SetOutputToNull()
  $wavPath = Join-Path $workDir "$id.wav"
  $seconds = [VoiceWave]::TrimAndNormalize($stream.ToArray(), $sampleRate, $wavPath)
  Convert-ToMp3 $wavPath $id
  $window = $lines.story | Where-Object { $_.id -eq $id } | ForEach-Object { $_.to - $_.from }
  '{0,-18} {1,5:N2}s {2}' -f $id, $seconds, $(if ($window -and $seconds -gt $window) { "LONGER THAN ITS ${window}s WINDOW" })
}
$synthesizer.Dispose()
Remove-Item -Recurse -Force $workDir
