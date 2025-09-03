import * as lexBookingIntent from "./lex-bookingIntent";
import * as lexNavigationIntent from "./lex-navigationIntent";
import * as lexEscalationIntent from "./lex-escalation";
import * as lexFaqIntents from "./lex-faqIntents";
import { Output } from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import { createLexLambdaIAM } from "./lambda";
import { lexBot, lexBotLocale } from "./lex";

interface DalScooterLexBot {
    lexBotId: Output<string>,
    lexBotLocaleId: Output<string>
}

function setupIntents(lexBot: aws.lex.V2modelsBot, lexBotLocale: aws.lex.V2modelsBotLocale) {
    const bookingReferenceIntent = lexBookingIntent.createIntent(lexBot, lexBotLocale);
    const escalationIntent = lexEscalationIntent.createIntent(lexBot, lexBotLocale);
    const navigationIntent = lexNavigationIntent.createIntent(lexBot, lexBotLocale);
    const faqIntents = lexFaqIntents.createFAQIntents(lexBot, lexBotLocale);

    lexBookingIntent.setupSlots(lexBot, lexBotLocale, bookingReferenceIntent);
    lexEscalationIntent.setupSlots(lexBot, lexBotLocale, escalationIntent);
    return {
        bookingReferenceIntent: bookingReferenceIntent.id,
        navigationIntent: navigationIntent.id,
        escalationIntent: escalationIntent.id,
    };
}


export const provisionLexBot = (bookingsTable: aws.dynamodb.Table): DalScooterLexBot => {
    createLexLambdaIAM(bookingsTable);

    const intentsIds = setupIntents(lexBot, lexBotLocale);

    return {
        lexBotId: lexBot.id,
        lexBotLocaleId: lexBotLocale.localeId,
    }
}
