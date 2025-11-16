#!/usr/bin/env node

import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import express from 'express';
import { randomUUID } from 'node:crypto';
import {AirtableService} from './airtableService.js';
import {AirtableMCPServer} from './mcpServer.js';

const main = async () => {
	const port = parseInt(process.env.PORT || '3000', 10);
	if (isNaN(port) || port <= 0) {
		console.error('Invalid PORT environment variable. Using default port 3000.');
	}

	const app = express();
	app.use(express.json());

	// Mount MCP routes
	app.all('/mcp', async (req, res) => {
		try {
			// Extract API key from Authorization header
			const authHeader = req.headers.authorization;
			if (!authHeader || !authHeader.startsWith('Bearer ')) {
				res.status(401).json({ error: 'Missing or invalid Authorization header. Use "Authorization: Bearer <your-api-key>"' });
				return;
			}

			const apiKey = authHeader.slice(7); // Remove 'Bearer ' prefix
			if (!apiKey.trim()) {
				res.status(401).json({ error: 'Empty API key in Authorization header' });
				return;
			}

			// Create a new service instance for each request with the API key
			const airtableService = new AirtableService(apiKey);
			const server = new AirtableMCPServer(airtableService);

			// Create a new transport instance for each request (stateless)
			const transport = new StreamableHTTPServerTransport({
				sessionIdGenerator: undefined,
        		enableJsonResponse: true
			});

			// Connect server to transport and handle the request
			await server.connect(transport);
			await transport.handleRequest(req, res, req.body);
		} catch (error) {
			console.error('HTTP transport error:', error);
			if (!res.headersSent) {
				res.status(500).json({ error: 'Internal server error' });
			}
		}
	});
	

	app.listen(port, () => {
		console.log(`Airtable MCP Server listening on port ${port}`);
		console.log('Use Authorization: Bearer <your-api-key> header for authentication');
		console.log('Each request is stateless - API key must be provided in every request');
	});
};

main().catch((error: unknown) => {
	console.error(error);
	process.exit(1);
});
