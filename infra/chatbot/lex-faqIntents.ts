import * as aws from "@pulumi/aws";
import { getCommonIntentSettings } from "../utils/";

// FAQ Response Intents - these handle the button clicks from navigation help
const createFAQIntent = (
    name: string,
    utterances: string[],
    response: string,
    lexBot: aws.lex.V2modelsBot,
    lexBotLocale: aws.lex.V2modelsBotLocale
) => {
    const sampleUtterances = utterances.map((utterance) => ({ utterance }));

    const initialResponseSetting = {
        initialResponse: {
            messageGroups: [
                {
                    message: {
                        plainTextMessage: {
                            value: response,
                        },
                    },
                },
            ],
        },
        nextStep: {
            dialogAction: { type: "FulfillIntent" },
        },
    };

    const confirmationSetting = {
        active: false,
        promptSpecification: {
            messageGroups: [
                {
                    message: {
                        plainTextMessage: {
                            value: "Are you sure?",
                        },
                    },
                },
            ],
            allowInterrupt: true,
            maxRetries: 2,
        },
    };

    return new aws.lex.V2modelsIntent(
        name,
        {
            ...getCommonIntentSettings(
                lexBot.id,
                name,
                `FAQ response for ${name}`,
                sampleUtterances,
                initialResponseSetting,
                confirmationSetting,
                false, // fulfillmentCodeHook
                false // dialogCodeHook
            ),
        },
        { dependsOn: [lexBot, lexBotLocale] }
    );
};

export const createFAQIntents = (
    lexBot: aws.lex.V2modelsBot,
    lexBotLocale: aws.lex.V2modelsBotLocale
) => {
    const signupIntent = createFAQIntent(
        "SignupHelpIntent",
        [
            "signup_help",
            "sign up help",
            "how to register",
            "account setup",
            "sign up and account setup",
        ],
        "To sign up: Click 'Sign Up' at top-right, enter your email, check for confirmation email, click the verification link, then complete your profile. Use an email you check regularly and a strong password. Check spam folder if verification email doesn't arrive.",
        lexBot,
        lexBotLocale
    );

    const mfaIntent = createFAQIntent(
        "MFAHelpIntent",
        ["mfa_help", "enable mfa", "multi factor authentication"],
        "DALScooter uses a 3-factor authentication system for enhanced security: 1) Email and password login, 2) Security question verification, 3) Caesar cipher challenge. This multi-layered approach protects your account better than traditional single-password systems.",
        lexBot,
        lexBotLocale
    );

    const securityIntent = createFAQIntent(
        "SecurityHelpIntent",
        [
            "security_help",
            "password_help",
            "reset password",
            "security questions",
            "password and security",
        ],
        "Security Questions: During signup, you select a security question and provide an answer. This is used as the second factor during login. Choose a question with an answer you'll remember. For password security, use strong passwords with at least 8 characters. Contact support if you need help with account recovery.",
        lexBot,
        lexBotLocale
    );

    const pricingIntent = createFAQIntent(
        "PricingHelpIntent",
        [
            "pricing_help",
            "pricing information",
            "how much does it cost",
            "pricing",
        ],
        "DALScooter hourly rates: eBike Electric Cruiser at $12/hour, Gyro Pro X1 Gyroscooter at $15/hour, and Segway Elite at $18/hour. All vehicles include features like GPS tracking, LED lights, and mobile app connectivity. Book through your dashboard after signing up.",
        lexBot,
        lexBotLocale
    );

    const otherIntent = createFAQIntent(
        "OtherHelpIntent",
        [
            "other_help",
            "other questions",
            "general help",
            "general help and faqs",
        ],
        "For more help: Check our FAQ section, use 'Report an issue' for technical problems, browse help guides, or join our community forum. Our support team is available for additional assistance!",
        lexBot,
        lexBotLocale
    );

    return {
        signupIntent: signupIntent.id,
        mfaIntent: mfaIntent.id,
        securityIntent: securityIntent.id,
        pricingIntent: pricingIntent.id,
        otherIntent: otherIntent.id,
    };
};
