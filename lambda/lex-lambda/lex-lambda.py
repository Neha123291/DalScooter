import json
import logging
import os
import re
import time
from enum import Enum

import boto3

logger = logging.getLogger()
logger.setLevel(logging.INFO)

# ───────── AWS clients ─────────────────────────────────────
dynamodb = boto3.resource("dynamodb")
ses = boto3.client("ses")

TABLE_NAME = os.getenv("BOOKINGS_TABLE", "Bookings")
SES_FROM_ADDRESS = os.getenv("DEFAULT_EMAIL_ADDRESS")
SES_SUPPORT_ADDRESS = os.getenv("DEFAULT_EMAIL_ADDRESS")
table = dynamodb.Table(TABLE_NAME)


# ───────── Intent names ────────────────────────────────────
class Intent(Enum):
    BOOKING_REFERENCE = "BookingReferenceIntent"
    NAVIGATION_HELP = "NavigationHelpIntent"
    ESCALATION = "EscalationIntent"
    FALLBACK = "AMAZON.FallbackIntent"


def delegate(event):
    return {
        "sessionState": {
            **event["sessionState"],
            "dialogAction": {"type": "Delegate"},
        },
        "messages": [],
    }


def close(event, state: str, message: str):
    return {
        "sessionState": {
            **event["sessionState"],
            "intent": {**event["sessionState"]["intent"], "state": state},
            "dialogAction": {"type": "Close"},
        },
        "messages": [{"contentType": "PlainText", "content": message}],
    }


# ───────── Navigation FAQ (plain text) ─────────
FAQ = {
    "signup": "To sign up, click Sign-Up at the top-right, enter your email, then confirm via the link we send.",
    "mfa": "To enable MFA, open Settings → Security, click Enable MFA, and follow the on-screen steps.",
    "resetpwd": "Click Forgot Password on the login page and follow the prompts.",
    "pricing": "You can find our current plans on the Pricing page. Monthly plans start at $9.",
    "addsq": "Add a security question under Settings → Security Questions. Pick a question and save your answer.",
    "failq": "If your security-question answer fails, click Forgot Answer on the login page to reset it.",
}

DEFAULT_NAV_MSG = (
    "I can help with sign-up, MFA setup, password resets, or security-question issues. "
    "Which one would you like assistance with?"
)

FAQ_REGEX = [
    (re.compile(r"sign.?up|register", re.I), "signup"),
    (re.compile(r"mfa|multi[- ]factor", re.I), "mfa"),
    (re.compile(r"reset|change.*password", re.I), "resetpwd"),
    (re.compile(r"price|pricing|cost|plan|tariff", re.I), "pricing"),
    (re.compile(r"add.*security question", re.I), "addsq"),
    (re.compile(r"security question.*fail", re.I), "failq"),
]


def handle_navigation(event):
    # This function should not be called anymore since navigation
    # is now handled directly in Lex bot configuration
    return close(
        event, "Fulfilled", "Navigation help is available through the bot menu options."
    )


# ───────── BookingReferenceIntent ─────────────
def handle_booking_reference(intent, event):
    logger.info("Processing booking reference intent: %s", intent)
    slots = intent["slots"]
    code = slots.get("BookingId", {}).get("value", {}).get("interpretedValue")
    if not code:
        return close(event, "Failed", "Booking reference code is required.")

    try:
        item = table.get_item(Key={"bookingId": code}).get("Item")
    except Exception as exc:
        logger.error("DynamoDB error: %s", exc)
        return close(event, "Failed", "Temporary error. Please try again later.")

    if not item:
        return close(event, "Failed", "No booking found for that reference code.")

    access = item.get("accessCode")
    start, end = item.get("startTime"), item.get("endTime")
    if not (access and start and end):
        return close(event, "Failed", "Booking record is incomplete.")

    now = int(time.time())
    used_minutes = max(0, (now - start) // 60)
    left_minutes = max(0, (end - now) // 60)

    msg = (
        f"Your bike access code is {access}. "
        f"You've used {used_minutes} min; {left_minutes} min remain."
    )
    return close(event, "Fulfilled", msg)


# ───────── EscalationIntent (slots → SES) ────────────────
def handle_escalation(intent, event):
    slots = intent.get("slots", {})
    email = slots.get("Email").get("value", {}).get("interpretedValue")
    desc = slots.get("IssueDescription").get("value", {}).get("interpretedValue")

    if not email:
        return delegate(event)
    if not desc:
        return delegate(event)

    try:
        ses.send_email(
            Source=SES_FROM_ADDRESS,
            Destination={"ToAddresses": [SES_SUPPORT_ADDRESS]},
            Message={
                "Subject": {"Data": "New escalation request"},
                "Body": {
                    "Text": {"Data": f"Issue reported from {email}\n\nDetails:\n{desc}"}
                },
            },
        )
        return close(
            event,
            "Fulfilled",
            "Thanks! Your issue has been forwarded support will contact you soon.",
        )
    except Exception as exc:
        logger.error("SES error: %s", exc)
        return close(
            event,
            "Failed",
            "Sorry, something went wrong while sending your request. Please try later.",
        )


# ───────── Lambda entrypoint ─────────────────────────────
def lambda_handler(event, _ctx):
    logger.info("EVENT %s", json.dumps(event))

    try:
        intent = event["sessionState"]["intent"]
        name = intent["name"]
        source = event["invocationSource"]

        if source == "DialogCodeHook":
            return delegate(event)

        if name == Intent.BOOKING_REFERENCE.value:
            return handle_booking_reference(intent, event)

        if name == Intent.ESCALATION.value:
            return handle_escalation(intent, event)

        if name == Intent.NAVIGATION_HELP.value:
            return handle_navigation(event)

        return close(
            event,
            "Fulfilled",
            "I'm not sure how to help with that. Try choosing an option from the menu.",
        )

    except Exception as exc:
        logger.error("Lambda execution error: %s", exc)
        # Return a user-friendly error message for unauthorized access
        if "not authorized" in str(exc).lower() or "access denied" in str(exc).lower():
            return close(
                event,
                "Failed",
                "This feature requires you to be signed in. Please sign in to access booking and support features, or use the navigation help which is available to all users.",
            )
        else:
            return close(
                event,
                "Failed",
                "Sorry, I'm experiencing technical difficulties. Please try again later or use the navigation help for general questions.",
            )
