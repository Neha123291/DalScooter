import json
import os
from get_bikes import lambda_handler as get_bikes_handler
from post_bikes import lambda_handler as post_bikes_handler
from put_bikes import lambda_handler as put_bikes_handler
from delete_bikes import lambda_handler as delete_bikes_handler

def lambda_handler(event, context):
    """Main Lambda function that routes to appropriate handler based on HTTP method"""
    try:
        http_method = event.get('httpMethod', 'GET')
        path = event.get('path', '')
        
        # Handle OPTIONS requests for CORS preflight
        if http_method == 'OPTIONS':
            return {
                'statusCode': 200,
                'headers': {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                    'Access-Control-Max-Age': '86400'
                },
                'body': ''
            }
        
        # Route based on HTTP method and path
        if http_method == 'GET' and path.endswith('/bikes'):
            return get_bikes_handler(event, context)
        elif http_method == 'POST' and path.endswith('/bikes'):
            return post_bikes_handler(event, context)
        elif http_method == 'PUT' and '/bikes/' in path:
            return put_bikes_handler(event, context)
        elif http_method == 'DELETE' and '/bikes/' in path:
            return delete_bikes_handler(event, context)
        else:
            return {
                'statusCode': 405,
                'headers': {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
                },
                'body': json.dumps({
                    'success': False,
                    'error': 'MethodNotAllowed',
                    'message': f'Method {http_method} not allowed for path {path}'
                })
            }
            
    except Exception as e:
        print(f"Unexpected error in main handler: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
            },
            'body': json.dumps({
                'success': False,
                'error': 'InternalServerError',
                'message': f'Unexpected error: {str(e)}'
            })
        } 