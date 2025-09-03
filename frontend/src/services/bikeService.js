import { getBikes as apiGetBikes, createBike as apiCreateBike, updateBike as apiUpdateBike, deleteBike as apiDeleteBike } from '../config/api';

/**
 * Bike Service for DALScooter Frontend
 * 
 * This service handles all bike management operations including:
 * - Getting bikes for a franchise
 * - Creating new bikes
 * - Updating existing bikes
 * - Deleting bikes
 * 
 * All operations require franchise authentication and proper error handling.
 */

class BikeService {
    constructor() {
        this.franchiseId = this.getFranchiseId();
    }

    /**
     * Get franchise ID from local storage or user session
     */
    getFranchiseId() {
        // For now, use a mock franchise ID - in production this would come from user session
        return localStorage.getItem('franchiseId') || 'FRANCHISE-001';
    }

    /**
     * Get all bikes for the current franchise
     * @param {Object} filters - Optional filters (status, type, limit, nextToken)
     * @returns {Promise<Object>} - Bike list response
     */
    async getBikes(filters = {}) {
        try {
            // Add user email to filters (backend will get franchise ID from users table)
            const filtersWithEmail = { ...filters, userEmail: this.getUserEmail() };
            const response = await apiGetBikes(filtersWithEmail);
            return response;
        } catch (error) {
            console.error('Error fetching bikes:', error);
            throw error;
        }
    }

    /**
     * Create a new bike
     * @param {Object} bikeData - Bike data (type, hourlyRate, accessCode, etc.)
     * @returns {Promise<Object>} - Created bike data
     */
    async createBike(bikeData) {
        try {
            // Add user email to bike data (backend will get franchise ID from users table)
            const bikeDataWithEmail = { ...bikeData, userEmail: this.getUserEmail() };
            return await apiCreateBike(bikeDataWithEmail);
        } catch (error) {
            throw error;
        }
    }

    /**
     * Get user email from local storage or user session
     */
    getUserEmail() {
        // Get user email from authentication or user session
        return localStorage.getItem('userEmail') || sessionStorage.getItem('userEmail') || 'nehatest@gmail.com';
    }

    /**
     * Update an existing bike
     * @param {string} bikeId - Bike ID to update
     * @param {Object} updateData - Fields to update
     * @returns {Promise<Object>} - Updated bike data
     */
    async updateBike(bikeId, updateData) {
        try {
            return await apiUpdateBike(bikeId, updateData);
        } catch (error) {
            throw error;
        }
    }

    /**
     * Delete a bike (soft delete)
     * @param {string} bikeId - Bike ID to delete
     * @returns {Promise<Object>} - Deletion response
     */
    async deleteBike(bikeId) {
        try {
            return await apiDeleteBike(bikeId);
        } catch (error) {
            throw error;
        }
    }

    /**
     * Update bike status
     * @param {string} bikeId - Bike ID
     * @param {string} status - New status (AVAILABLE, BOOKED, MAINTENANCE, DELETED)
     * @returns {Promise<Object>} - Updated bike data
     */
    async updateBikeStatus(bikeId, status) {
        return this.updateBike(bikeId, { status });
    }

    /**
     * Get bike by ID
     * @param {string} bikeId - Bike ID
     * @returns {Promise<Object>} - Bike data
     */
    async getBikeById(bikeId) {
        try {
            // For now, we'll get the bike from the bikes list
            // In a real implementation, there would be a specific endpoint
            const bikesResponse = await this.getBikes();
            if (bikesResponse.success && bikesResponse.data) {
                const bike = bikesResponse.data.bikes.find(b => b.bikeId === bikeId);
                if (bike) {
                    return { success: true, data: bike };
                }
            }
            return { success: false, error: 'Bike not found' };
        } catch (error) {
            console.error('Error fetching bike:', error);
            throw error;
        }
    }
}

// Export singleton instance
export const bikeService = new BikeService();
export default bikeService; 