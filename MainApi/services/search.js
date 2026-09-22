const Movie = require('../models/movie'); // Import the Movie model

exports.searchMovies = async (query) => {
    try {
        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // Treat the query as plain text
        const regex = new RegExp(escaped, 'i'); // Case-insensitive regex for matching
        return await Movie.find({
            $or: [
                { name: regex },
                { description: regex },
                { author: regex },
                { 'cast.name': regex },
                { 'cast.role': regex },
                { 'properties.genre': regex },
                { 'properties.director': regex },
                { 'properties.language': regex },
            ],
        });
    } catch (error) {
        throw new Error(`Error during movie search: ${error.message}`);
    }
};
