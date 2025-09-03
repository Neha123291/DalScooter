import json
import os

import boto3
from botocore.exceptions import ClientError

# Initialize SES client
ses_client = boto3.client('ses', region_name='us-east-1')
bookings_table_name = os.environ.get('BOOKING_TABLE_NAME', 'DalScooter-Bookings')
bikes_table_name = os.environ.get('BIKE_INVENTORY_TABLE_NAME', 'DalScooter-BikeInventory')
sender_email = os.environ.get('SENDER_EMAIL')
default_receiver_email = os.environ.get('RECEIVER_EMAIL')

def lambda_handler(event, context):
    """
    Lambda function to send email notifications via SES
    Triggered by SQS messages
    """
    
    # Process each SQS record
    for record in event['Records']:
        try:
            # Parse the message body
            message_group_id = record.get('attributes', {}).get('MessageGroupId', None)
            message_body = json.loads(record['body'])
            user_email = message_body.get('userEmail', default_receiver_email)
            
            # Determine the notification type and content
            notification_subject = "Notification from DALScooter"
            notification_body = f"You have a new notification: {json.dumps(message_body, indent=2)}"
            
            # Handle different types of notifications
            if message_group_id == 'booking-approval':
                booking_id = message_body.get('bookingId', None)
                bike_id = message_body.get('bikeId', None)
                access_code = message_body.get('accessCode', "N/A")
                end_time = message_body.get('endTime', "N/A")

                if booking_id and bike_id:
                    approve_booking(booking_id, bike_id)
                    notification_subject = "Booking Approval Notification"
                    notification_body = f"Your booking has been approved.<br>Access Code: {access_code}<br>Bike ID: {bike_id}<br>End Time: {end_time}"

            # elif message_group_id == 'user-login':
            #     notification_subject = "DALScooter Login Notification"
            #     notification_body = f"Successful login for user: {message_body.get('userId', 'N/A')}"

            # elif message_group_id == 'user-registration':
            #     notification_subject = "Welcome to DALScooter!"
            #     notification_body = f"Registration successful for user: {message_body.get('userId', 'N/A')}"
        except Exception as error:
            continue

        try:
            # Send the email notification
            send_ses_email(
                to_email=user_email,
                from_email=sender_email,
                subject=notification_subject,
                body=notification_body
            )
        except Exception as e:
            if "Email address is not verified" in str(e):
                try:
                    send_ses_email(
                        to_email=default_receiver_email,
                        from_email=sender_email,
                        subject=notification_subject,
                        body=notification_body
                    )
                except Exception as default_email_error:
                    pass
            else:
                pass
            continue
    
    return {
        'statusCode': 200,
        'body': json.dumps({'message': 'Notifications processed successfully'})
    }

def send_ses_email(to_email, from_email, subject, body):
    """
    Send email using Amazon SES
    """
    if not to_email or not from_email:
        raise ValueError("Both to_email and from_email must be provided")
    
    try:
        # Email configuration
        email_params = {
            'Destination': {
                'ToAddresses': [to_email]
            },
            'Source': from_email,
            'Message': {
                'Subject': {
                    'Data': subject,
                    'Charset': 'UTF-8'
                },
                'Body': {
                    'Text': {
                        'Data': body,
                        'Charset': 'UTF-8'
                    },
                    'Html': {
                        'Data': f"""
                        <html>
                            <head></head>
                            <body>
                                <h2>DALScooter Notification</h2>
                                <p>{body}</p>
                                <hr>
                                <p><small>This is an automated message from DALScooter.</small></p>
                            </body>
                        </html>
                        """,
                        'Charset': 'UTF-8'
                    }
                }
            }
        }
        
        # Send the email
        response = ses_client.send_email(**email_params)
        message_id = response['MessageId']
        
        
        return message_id
        
    except ClientError as e:
        error_code = e.response['Error']['Code']
        error_message = e.response['Error']['Message']
        raise e
    except Exception as e:
        raise e

def approve_booking(booking_id, bike_id):
    # update booking status in the dynamodb table
    dynamodb = boto3.resource('dynamodb')
    bookings_table = dynamodb.Table(bookings_table_name)
    bikes_table = dynamodb.Table(bikes_table_name)

    # Update the booking approvalStatus to APPROVED, status to ACTIVE
    try:
        response = bookings_table.update_item(
            Key={'bookingId': booking_id},
            UpdateExpression='SET #approvalStatus = :approved, #status = :active',
            ExpressionAttributeNames={
                '#approvalStatus': 'approvalStatus',
                '#status': 'status'
            },
            ExpressionAttributeValues={
                ':approved': 'APPROVED',
                ':active': 'ACTIVE'
            },
        )
    except Exception as e:
        pass

    # Update the bike status to Active
    try:
        response = bikes_table.update_item(
            Key={'bikeId': bike_id},
            UpdateExpression='SET #status = :active',
            ExpressionAttributeNames={'#status': 'status'},
            ExpressionAttributeValues={':active': 'ACTIVE'},
        )
    except Exception as e:
        pass