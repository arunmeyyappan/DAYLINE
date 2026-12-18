const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function installService() {
  const agentPath = path.join(__dirname, '..', '..', 'dist', 'index.js');
  const serviceName = 'DAYLINE Agent';
  const serviceDescription = 'DAYLINE Windows Companion Agent for system monitoring';
  
  console.log('Installing DAYLINE Agent as Windows Service...');
  
  try {
    // Create a simple Windows service using nssm (Non-Sucking Service Manager)
    // This is a placeholder - in production you'd use a proper service installer
    
    // For now, create a startup shortcut
    const startupPath = path.join(
      process.env.APPDATA,
      'Microsoft',
      'Windows',
      'Start Menu',
      'Programs',
      'Startup',
      'DAYLINE Agent.lnk'
    );
    
    // Create a batch file to run the agent
    const batPath = path.join(path.dirname(agentPath), 'start-agent.bat');
    const batContent = `@echo off
cd /d "${path.dirname(agentPath)}"
node "${agentPath}"
`;
    fs.writeFileSync(batPath, batContent);
    
    // Create shortcut using PowerShell
    const psScript = `
      $WshShell = New-Object -comObject WScript.Shell
      $Shortcut = $WshShell.CreateShortcut("${startupPath}")
      $Shortcut.TargetPath = "${batPath}"
      $Shortcut.WorkingDirectory = "${path.dirname(agentPath)}"
      $Shortcut.Description = "${serviceDescription}"
      $Shortcut.Save()
    `;
    
    execSync(`powershell -Command "${psScript}"`, { stdio: 'inherit' });
    
    console.log('DAYLINE Agent installed to startup successfully!');
    console.log('The agent will start automatically when you log in.');
    console.log('');
    console.log('To run manually: node dist/index.js');
    console.log('To uninstall: npm run uninstall:service');
  } catch (error) {
    console.error('Installation failed:', error.message);
    process.exit(1);
  }
}

installService();