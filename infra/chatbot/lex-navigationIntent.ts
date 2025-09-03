import * as aws from "@pulumi/aws";
import { getCommonIntentSettings } from "../utils/";

const getSampleUtterances = () => {
    return [
        { utterance: "Navigation help" },
        { utterance: "Help with sign up" },
        { utterance: "How to enable MFA?" },
        { utterance: "Reset my password" },
        { utterance: "What is the pricing?" },
        { utterance: "Other question" },
    ];
};

const getInitialResponseSetting = () => {
    return {
        initialResponse: {
            messageGroups: [
                {
                    message: {
                        plainTextMessage: {
                            value: "I can help you with common questions about DALScooter. Please choose from the options below:",
                        },
                    },
                },
                {
                    message: {
                        imageResponseCard: {
                            title: "Navigation Help",
                            subtitle: "Choose what you'd like help with:",
                            buttons: [
                                {
                                    text: "Sign Up & Account Setup",
                                    value: "signup_help"
                                },
                                {
                                    text: "Password & Security",
                                    value: "security_help"
                                },
                                {
                                    text: "Pricing Information",
                                    value: "pricing_help"
                                },
                                {
                                    text: "MFA Setup",
                                    value: "mfa_help"
                                },
                                {
                                    text: "General Help & FAQs",
                                    value: "other_help"
                                }
                            ]
                        }
                    }
                }
            ],
        },
        nextStep: { dialogAction: { type: "FulfillIntent" } },
    };
};

const getConfirmationSettings = () => {
    return {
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
        declinationResponse: {
            messageGroups: [
                {
                    message: {
                        plainTextMessage: {
                            value: "Okay, let me know if you need anything else.",
                        },
                    },
                },
            ],
        },
    };
};

export const createIntent = (lexBot: aws.lex.V2modelsBot, lexBotLocale: aws.lex.V2modelsBotLocale) =>
    new aws.lex.V2modelsIntent(
        "NavigationHelpIntent",
        {
            ...getCommonIntentSettings(
                lexBot.id,
                "NavigationHelpIntent",
                "Quick answers for sign-up, MFA and password topics",
                getSampleUtterances(),
                getInitialResponseSetting(),
                getConfirmationSettings(),
                false, // fulfillmentCodeHook
                false  // dialogCodeHook
            ),
        },
        { dependsOn: [lexBot, lexBotLocale] }
    );
