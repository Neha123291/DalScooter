import { LexRuntimeV2Client, RecognizeTextCommand } from "@aws-sdk/client-lex-runtime-v2";
import { fromCognitoIdentityPool } from "@aws-sdk/credential-providers";

const REGION = import.meta.env.VITE_AWS_REGION || "us-east-1";
const botId = import.meta.env.VITE_LEX_BOT_ID;
const botAliasId = import.meta.env.VITE_LEX_BOT_ALIAS_ID;
const localeId = import.meta.env.VITE_LEX_LOCALE_ID;

export const lexClient = new LexRuntimeV2Client({
    region: REGION,
    credentials: fromCognitoIdentityPool({
        clientConfig: { region: REGION },
        identityPoolId: import.meta.env.VITE_AWS_IDENTITY_POOL_ID,
    }),
});

export async function sendText(text, sessionId = crypto.randomUUID()) {
    console.log("Sending to Lex:", text);
    console.log("Session ID:", sessionId);
    const cmd = new RecognizeTextCommand({
        botId,
        botAliasId,
        localeId,
        sessionId,
        text,
    });
    const response = await lexClient.send(cmd);
    console.log("Lex Response:", response);
    return response;
}
