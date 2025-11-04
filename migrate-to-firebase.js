#!/usr/bin/env node

/**
 * Migration script to help set up Firebase Functions
 * Run this script to set up environment variables and deploy
 */

const { execSync } = require('child_process');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function main() {
  console.log('🚀 Firebase Functions Migration Helper\n');

  try {
    // Check if Firebase CLI is installed
    execSync('firebase --version', { stdio: 'ignore' });
    console.log('✅ Firebase CLI is installed');
  } catch (error) {
    console.log('❌ Firebase CLI not found. Please install it first:');
    console.log('npm install -g firebase-tools');
    process.exit(1);
  }

  // Get environment variables
  console.log('\n📝 Setting up environment variables...\n');

  const mongoUri = await question('Enter your MongoDB URI: ');
  const jwtSecret = await question('Enter your JWT secret (or press Enter for auto-generated): ');
  const clientUrl = await question('Enter your frontend URL (e.g., https://yourdomain.com): ');

  const finalJwtSecret = jwtSecret || require('crypto').randomBytes(64).toString('hex');

  console.log('\n🔧 Setting Firebase Functions configuration...\n');

  try {
    // Set environment variables
    execSync(`firebase functions:config:set mongodb.uri="${mongoUri}"`, { stdio: 'inherit' });
    execSync(`firebase functions:config:set jwt.secret="${finalJwtSecret}"`, { stdio: 'inherit' });
    execSync(`firebase functions:config:set client.url="${clientUrl}"`, { stdio: 'inherit' });

    console.log('\n✅ Environment variables set successfully!');

    // Install dependencies
    console.log('\n📦 Installing dependencies...\n');
    execSync('cd functions && npm install', { stdio: 'inherit' });

    console.log('\n✅ Dependencies installed successfully!');

    // Ask about deployment
    const shouldDeploy = await question('\nDo you want to deploy now? (y/N): ');

    if (shouldDeploy.toLowerCase() === 'y' || shouldDeploy.toLowerCase() === 'yes') {
      console.log('\n🚀 Deploying to Firebase Functions...\n');
      execSync('firebase deploy --only functions', { stdio: 'inherit' });
      console.log('\n✅ Deployment completed!');

      // Get project info
      try {
        const projectInfo = execSync('firebase projects:list --json', { encoding: 'utf8' });
        const projects = JSON.parse(projectInfo);
        const currentProject = projects.find(p => p.current);
        
        if (currentProject) {
          console.log('\n🎉 Your API is now available at:');
          console.log(`https://us-central1-${currentProject.projectId}.cloudfunctions.net/api`);
          console.log('\n📋 Update your frontend configuration to use this URL.');
        }
      } catch (error) {
        console.log('\n✅ Deployment completed! Check Firebase Console for your function URL.');
      }
    } else {
      console.log('\n📝 To deploy later, run: firebase deploy --only functions');
    }

    console.log('\n📖 For more information, see FIREBASE_DEPLOYMENT_GUIDE.md');

  } catch (error) {
    console.error('\n❌ Error during setup:', error.message);
    process.exit(1);
  }

  rl.close();
}

main().catch(console.error);