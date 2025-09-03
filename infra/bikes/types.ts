import * as aws from "@pulumi/aws";

export interface BikeTables {
    bikeInventoryTable: aws.dynamodb.Table;
}

export interface Bike {
    bikeId: string;
    franchiseId: string;
    type: string;
    status: 'AVAILABLE' | 'BOOKED' | 'MAINTENANCE' | 'DELETED';
    hourlyRate: number;
    accessCode: string;
    discountCode?: string;
    features?: string;
    createdAt: string;
    updatedAt: string;
    location?: string;
    description?: string;
}

export interface CreateBikeRequest {
    type: string;
    hourlyRate: number;
    accessCode: string;
    discountCode?: string;
    features?: string;
    location?: string;
    description?: string;
}

export interface UpdateBikeRequest {
    type?: string;
    hourlyRate?: number;
    accessCode?: string;
    discountCode?: string;
    features?: string;
    status?: 'AVAILABLE' | 'BOOKED' | 'MAINTENANCE' | 'DELETED';
    location?: string;
    description?: string;
}

export interface BikeListResponse {
    bikes: Bike[];
    nextToken?: string;
    totalCount: number;
}

export interface BikeResponse {
    success: boolean;
    data?: Bike | BikeListResponse;
    error?: string;
    message?: string;
} 