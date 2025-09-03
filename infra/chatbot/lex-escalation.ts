import * as aws from "@pulumi/aws";
import { getCommonIntentSettings, getCommonSlotSettings } from "../utils/";

const getSampleUtterances = () => {
    return [
        { utterance: "Report an issue" },
        { utterance: "I need to report this" },
        { utterance: "Report my issue" },
        { utterance: "Contact support" },
    ];
};

const getConfirmationSettings = () => {
    return {
        promptSpecification: {
            messageGroups: [
                {
                    message: {
                        plainTextMessage: {
                            value:
                                "Are you sure you want to escalate this issue? With your email as: {Email} Issue as: {IssueDescription}?",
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
        confirmationNextStep: {
            dialogAction: {
                type: "FulfillIntent",
            },
        },
        active: true,
    };
};

const getInitialResponseSetting = () => {
    return {
        messageGroups: [
            {
                message: {
                    plainTextMessage: {
                        value:
                            "I can help with that! Before that I'll need few more details.",
                    },
                },
            },
        ],
        nextStep: {
            dialogAction: {
                type: "ElicitSlot",
                slotToElicit: "Email",
            },
        },
    };
};

export const createIntent = (
    lexBot: aws.lex.V2modelsBot, 
    lexBotLocale: aws.lex.V2modelsBotLocale,
) => {
    return new aws.lex.V2modelsIntent(
        "EscalationIntent",
        {
            ...getCommonIntentSettings(
                lexBot.id,
                "EscalationIntent",
                "Handles escalation requests",
                getSampleUtterances(),
                getInitialResponseSetting(),
                getConfirmationSettings()
            ),
        },
        { dependsOn: [lexBotLocale, lexBot] }
    );
};

const createEmailSlot = (
    lexBot: aws.lex.V2modelsBot, 
    lexBotLocale: aws.lex.V2modelsBotLocale,
    intent: aws.lex.V2modelsIntent
) => {
    return new aws.lex.V2modelsSlot("emailSlot", {
        name: "Email",
        intentId: intent.intentId,
        description: "User's email address",
        slotTypeId: "AMAZON.EmailAddress",
        ...getCommonSlotSettings(lexBot.id, "Please provide your email address."),
    }, {
        dependsOn: [lexBotLocale, lexBot, intent],
    });
};

const createIssueDescriptionSlot = (
    lexBot: aws.lex.V2modelsBot, 
    lexBotLocale: aws.lex.V2modelsBotLocale, 
    intent: aws.lex.V2modelsIntent
) => {
    return new aws.lex.V2modelsSlot("IssueDescriptionSlot", {
        name: "IssueDescription",
        intentId: intent.intentId,
        description: "Description of the issue",
        slotTypeId: "AMAZON.FreeFormInput",
        ...getCommonSlotSettings(lexBot.id, "Please describe the issue you are facing."),
    }, {
        dependsOn: [lexBotLocale, lexBot, intent],
    });
};

export const setupSlots = (
    lexBot: aws.lex.V2modelsBot, 
    lexBotLocale: aws.lex.V2modelsBotLocale, 
    intent: aws.lex.V2modelsIntent
) => {
    const emailSlot = createEmailSlot(lexBot, lexBotLocale, intent);
    const issueDescriptionSlot = createIssueDescriptionSlot(lexBot, lexBotLocale, intent);

    intent.id.apply((id) => {
        new aws.lex.V2modelsIntent(
            "escalationIntentPatch",
            {
                ...getCommonIntentSettings(
                    lexBot.id,
                    "EscalationIntent",
                    "Handles escalation requests",
                    getSampleUtterances(),
                    getInitialResponseSetting(),
                    getConfirmationSettings()
                ),
                slotPriorities: [
                    {
                        slotId: emailSlot.slotId,
                        priority: 1,
                    },
                    {
                        slotId: issueDescriptionSlot.slotId,
                        priority: 2,
                    },
                ],
            },
            {
                import: id,
                dependsOn: [lexBotLocale, lexBot, emailSlot, issueDescriptionSlot],
            }
        );
    });
};
