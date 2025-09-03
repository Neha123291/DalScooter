import * as pulumi from "@pulumi/pulumi";

const LEX_BOT_VERSION = "DRAFT";
const LEX_LOCALE_ID = "en_US";

export const getCommonSlotSettings = (lexBotId: pulumi.Input<string>, promptMessage: string) => {
    return {
        botId: lexBotId,
        botVersion: LEX_BOT_VERSION,
        localeId: LEX_LOCALE_ID,
        obfuscationSettings: [
            {
                obfuscationSettingType: "DefaultObfuscation",
            },
        ],
        valueElicitationSetting: {
            promptSpecification: {
                messageGroups: [
                    {
                        message: {
                            plainTextMessage: {
                                value: promptMessage,
                            },
                        },
                    },
                ],
                allowInterrupt: true,
                maxRetries: 2,
            },
            slotConstraint: "Required",
        },
    };
};

export const getCommonIntentSettings = (
    lexBotId: pulumi.Input<string>,
    name: string,
    description: string,
    sampleUtterances: { utterance: string }[],
    initialResponseSetting: any,
    confirmationSetting: any,
    fulfillmentCodeHook: boolean = true,
    dialogCodeHook: boolean = true
) => {
    return {
        name: name,
        description: description,
        botId: lexBotId,
        botVersion: LEX_BOT_VERSION,
        localeId: LEX_LOCALE_ID,
        sampleUtterances: sampleUtterances,
        initialResponseSetting: initialResponseSetting,
        confirmationSetting: confirmationSetting,
        fulfillmentCodeHook: {
            enabled: fulfillmentCodeHook,
        },
        dialogCodeHook: {
            enabled: dialogCodeHook,
        },
    };
};
