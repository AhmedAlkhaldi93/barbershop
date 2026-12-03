import { createHandler } from '../lib/app.js';
import { query } from '../lib/db.js';

export default createHandler(query);
