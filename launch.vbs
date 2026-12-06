Set WshShell = CreateObject("WScript.Shell")
Set FSO = CreateObject("Scripting.FileSystemObject")
WshShell.CurrentDirectory = "a:\System Center"

' Stop any previous server on port 3001 silently
WshShell.Run "cmd /c for /f ""tokens=5"" %a in ('netstat -aon ^| findstr "":3001"" ^| findstr ""LISTENING""') do taskkill /F /PID %a >nul 2>&1", 0, True

' Start Node server completely hidden
WshShell.Run "cmd /c node server/index.js", 0, False

' Wait 1 second for server to bind
WScript.Sleep 1000

appUrl = "http://localhost:3001"
browserExe = ""

If FSO.FileExists("C:\Program Files\Google\Chrome\Application\chrome.exe") Then
    browserExe = "C:\Program Files\Google\Chrome\Application\chrome.exe"
ElseIf FSO.FileExists("C:\Program Files (x86)\Google\Chrome\Application\chrome.exe") Then
    browserExe = "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
ElseIf FSO.FileExists("C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe") Then
    browserExe = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
ElseIf FSO.FileExists("C:\Program Files\Microsoft\Edge\Application\msedge.exe") Then
    browserExe = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
End If

If browserExe <> "" Then
    WshShell.Run """" & browserExe & """ --app=" & appUrl & " --start-maximized", 1, False
Else
    WshShell.Run appUrl, 1, False
End If
