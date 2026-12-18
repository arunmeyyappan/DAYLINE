const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function uninstallService() {
  const startupPath = path.join(
    process.env.APPDATA,
    'Microsoft',
    'Windows',
    'Start Menu',
    'Programs',
    'Startup',
    'DAYLINE Agent.lnk'
  );
  
  const agentPath = path.join(__dirname, '..', '..', 'dist');
  const batPath = path.join(agentPath, 'start-agent.bat');
  
  console.log('Uninstalling DAYLINE Agent...');
  
  try {
    // Remove startup shortcut
    if (fs.existsSync(startupPath)) {
      fs.unlinkSync(startupPath);
      console.log('Removed startup shortcut');
    }
    
    // Remove batch file
    if (fs.existsSync(batPath)) {
      fs.unlinkSync(batPath);
      console.log('Removed startup script');
    }
    
    console.log('DAYLINE Agent uninstalled successfully!');
  } catch (error) {
    console.error('Uninstallation failed:', error.message);
    process.exit(1);
  }
}

uninstallService();