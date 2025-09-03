import * as pulumi from "@pulumi/pulumi";
import * as fs from "fs";
import * as path from "path";

// Function to update frontend .env file with deployment outputs
export function updateFrontendEnv(outputs: {
    authApiUrl: pulumi.Output<string>;
    messageApiUrl: pulumi.Output<string>;
    userPoolId: pulumi.Output<string>;
    clientId: pulumi.Output<string>;
    lexBotId?: pulumi.Output<string>;
}) {
    // Combine all outputs and update .env when they're available
    pulumi.all([
        outputs.authApiUrl,
        outputs.messageApiUrl,
        outputs.userPoolId,
        outputs.clientId,
        outputs.lexBotId || pulumi.output("undefined")
    ]).apply(([authUrl, messageUrl, poolId, clientId, botId]) => {
        
        const frontendEnvPath = path.join(__dirname, "..", "..", "frontend", ".env");
        const frontendPublicPath = path.join(__dirname, "..", "..", "frontend", "public", "deployment-outputs.json");
        const projectRootPath = path.join(__dirname, "..", "..", "deployment-outputs.json");
        
        // Create deployment outputs JSON for dynamic loading
        const deploymentOutputs = {
            authApiUrl: { value: authUrl },
            messageApiUrl: { value: messageUrl },
            userPoolId: { value: poolId },
            clientId: { value: clientId },
            lexBotId: { value: botId },
            region: { value: "us-east-1" },
            lastUpdated: new Date().toISOString(),
            deploymentId: `deploy_${Date.now()}`
        };
        
        // Read existing .env file or create new content
        let envContent = "";
        try {
            envContent = fs.readFileSync(frontendEnvPath, "utf8");
        } catch (error) {
            console.log("Creating new .env file");
        }
        
        // Function to update or add environment variable
        const updateEnvVar = (content: string, key: string, value: string) => {
            const regex = new RegExp(`^${key}=.*, "m");
            const line = `${key}=${value}`;
            
            if (regex.test(content)) {
                return content.replace(regex, line);
            } else {
                return content + (content.endsWith("\n") ? "" : "\n") + line + "\n";
            }
        };
        
        // Update all environment variables with latest values
        envContent = updateEnvVar(envContent, "VITE_API_URL", authUrl);
        envContent = updateEnvVar(envContent, "VITE_MESSAGE_API_URL", messageUrl);
        envContent = updateEnvVar(envContent, "VITE_USER_POOL_ID", poolId);
        envContent = updateEnvVar(envContent, "VITE_CLIENT_ID", clientId);
        envContent = updateEnvVar(envContent, "VITE_LEX_BOT_ID", botId);
        envContent = updateEnvVar(envContent, "VITE_REGION", "us-east-1");
        
        // Ensure other standard variables exist
        if (!envContent.includes("VITE_APP_NAME=")) {
            envContent = updateEnvVar(envContent, "VITE_APP_NAME", "DalScooter");
        }
        if (!envContent.includes("VITE_VERSION=")) {
            envContent = updateEnvVar(envContent, "VITE_VERSION", "1.0.0");
        }
        if (!envContent.includes("VITE_TEAM=")) {
            envContent = updateEnvVar(envContent, "VITE_TEAM", "Team17");
        }
        if (!envContent.includes("GENERATE_SOURCEMAP=")) {
            envContent = updateEnvVar(envContent, "GENERATE_SOURCEMAP", "false");
        }
        if (!envContent.includes("VITE_DEBUG=")) {
            envContent = updateEnvVar(envContent, "VITE_DEBUG", "true");
        }
        
        // Add auto-update timestamp
        envContent = updateEnvVar(envContent, "VITE_LAST_DEPLOYMENT", new Date().toISOString());
        
        // Add header comment with timestamp
        const header = `# DalScooter Frontend Configuration - Team 17\n# Auto-generated during infrastructure deployment - ${new Date().toISOString()}\n# Last deployment: ${new Date().toLocaleString()}\n\n`;
        
        // Remove old header if exists
        envContent = envContent.replace(/^# DalScooter.*\n(# .*\n)*/m, "");
        
        // Add new header
        envContent = header + envContent.trim() + "\n";
        
        try {
            // Ensure directories exist
            const frontendDir = path.dirname(frontendEnvPath);
            const publicDir = path.dirname(frontendPublicPath);
            const projectDir = path.dirname(projectRootPath);
            
            if (!fs.existsSync(frontendDir)) {
                fs.mkdirSync(frontendDir, { recursive: true });
            }
            if (!fs.existsSync(publicDir)) {
                fs.mkdirSync(publicDir, { recursive: true });
            }
            if (!fs.existsSync(projectDir)) {
                fs.mkdirSync(projectDir, { recursive: true });
            }
            
            // Write .env file
            fs.writeFileSync(frontendEnvPath, envContent);
            
            // Write deployment outputs JSON files for dynamic loading
            const jsonContent = JSON.stringify(deploymentOutputs, null, 2);
            fs.writeFileSync(frontendPublicPath, jsonContent);
            fs.writeFileSync(projectRootPath, jsonContent);
            
            console.log("Frontend configuration updated successfully!");
            console.log(`   Auth API: ${authUrl}`);
            console.log(`   Message API: ${messageUrl}`);
            console.log(`   User Pool: ${poolId}`);
            console.log(`   Client ID: ${clientId}`);
            console.log(`   Lex Bot: ${botId}`);
        } catch (error) {
            console.error("Error updating configuration files:", error);
        }
    });
}

export default updateFrontendEnv;