import * as aws from "@pulumi/aws";
import { lexRole } from "./roles";

/**
 * AWS Lex Bot Configuration for DALScooter Virtual Assistant
 * 
 * This bot provides customer support functionality including:
 * - Navigation help within the application
 * - Booking reference lookups
 * - Customer concern escalation
 * 
 * Team: DALScooter Team 17
 * Course: CSCI 5410 - Serverless Computing
 */

// Create the main Lex bot
export const lexBot = new aws.lex.V2modelsBot("lexBot", {
    name: "lexBot",
    description: "Lex bot for Dalscooter",
    dataPrivacies: [{
        childDirected: false,
    }],
    idleSessionTtlInSeconds: 60,
    roleArn: lexRole.arn,
    tags: {
        project: "dalscooter",
    },
}, {
    dependsOn: [lexRole],
});

// Create the bot locale for English (US)
export const lexBotLocale = new aws.lex.V2modelsBotLocale("lexBotLocale", {
    botId: lexBot.id,
    botVersion: "DRAFT",
    localeId: "en_US",
    nLuIntentConfidenceThreshold: 0.5,
    voiceSettings: {
        engine: "standard",
        voiceId: "Joanna",
    },
}, {
    dependsOn: [lexBot],
});

// Note: V2modelsBotVersion is commented out because it doesn't support updates
// This resource should only be created once and then left unchanged
// Uncomment only for initial deployment, then comment out for subsequent updates

/*
const lexBotVersion = new aws.lex.V2modelsBotVersion("lexBotVersion", {
    botId: lexBot.id,
    localeSpecification: {
        en_US: {
            sourceBotVersion: "DRAFT",
        },
    },
}, {
    dependsOn: [lexBot, lexBotLocale],
});
*/
