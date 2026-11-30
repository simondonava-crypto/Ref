'use strict';
/* Vercel entry point: every /api/... request is sent here (see vercel.json) and handled by monetra.js. */
module.exports = require('../monetra').handler;
