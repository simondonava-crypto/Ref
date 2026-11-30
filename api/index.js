'use strict';
/* Vercel entry point: every /api/... request is sent here (see vercel.json) and handled by server.js. */
module.exports = require('../server').handler;
