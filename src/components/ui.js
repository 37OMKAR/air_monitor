// Shared colour tokens and formatters.
export const TXT = { red: '#C4262B', amber: '#A15C00', green: '#0B7A66', unknown: '#475569' }; // AA-contrast text colours on white
export const COL = { red: '#E5484D', amber: '#F5A524', green: '#13A58A', unknown: '#94a3b8' };
export const hr12 = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
export const pad = (h) => String(h % 24).padStart(2, '0') + ':00';
