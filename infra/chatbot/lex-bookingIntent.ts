import * as aws from "@pulumi/aws";
import { getCommonIntentSettings, getCommonSlotSettings } from "../utils/";

const getInitialResponseSetting = () => {
    return {
        initialResponse: {
            messageGroups: [
                {
                    message: {
                        plainTextMessage: {
                            value:
                                "Please provide your booking details to retrieve the reference.",
                        },
                    },
                },
            ],
        },
    };
};

const getConfirmationSettings = () => {
    return {
        active: true,
        promptSpecification: {
            messageGroups: [
                {
                    message: {
                        plainTextMessage: {
                            value:
                                "Are you sure you want to retrieve your booking reference with the bookingId: {BookingId}?",
                        },
                    },
                },
            ],
            allowInterrupt: true,
            maxRetries: 2,
        },
    };
};

const getSampleUtterances = () => {
    return [
        { utterance: "What is my booking reference?" },
        { utterance: "Booking reference" },
        { utterance: "Check my bookings" },
    ];
};

export const createIntent = (lexBot: aws.lex.V2modelsBot, lexBotLocale: aws.lex.V2modelsBotLocale) => {
    return new aws.lex.V2modelsIntent(
        "BookingReferenceIntent",
        {
            ...getCommonIntentSettings(
                lexBot.id,
                "BookingReferenceIntent",
                "Handles booking reference inquiries",
                getSampleUtterances(),
                getInitialResponseSetting(),
                getConfirmationSettings()
            ),
        },
        { dependsOn: [lexBotLocale, lexBot] }
    );
};

const createBookingIdSlot = (lexBot: aws.lex.V2modelsBot, intent: aws.lex.V2modelsIntent) => {
    return new aws.lex.V2modelsSlot("bookingIdSlot", {
        name: "BookingId",
        intentId: intent.intentId,
        description: "User's booking ID",
        slotTypeId: "AMAZON.AlphaNumeric",
        ...getCommonSlotSettings(lexBot.id, "Please provide your booking ID."),
    });
};

export const setupSlots = (
    lexBot: aws.lex.V2modelsBot, 
    lexBotLocale: aws.lex.V2modelsBotLocale, 
    intent: aws.lex.V2modelsIntent
) => {
    const bookingIdSlot = createBookingIdSlot(lexBot, intent);
    intent.id.apply((id) => {
        new aws.lex.V2modelsIntent(
            "bookingReferenceIntentPatch",
            {
                ...getCommonIntentSettings(
                    lexBot.id,
                    "BookingReferenceIntent",
                    "Handles booking reference inquiries",
                    getSampleUtterances(),
                    getInitialResponseSetting(),
                    getConfirmationSettings()
                ),
                slotPriorities: [
                    {
                        slotId: bookingIdSlot.slotId,
                        priority: 1,
                    },
                ],
            },
            {
                import: id,
                dependsOn: [lexBotLocale, lexBot, bookingIdSlot],
            }
        );
    });
};
