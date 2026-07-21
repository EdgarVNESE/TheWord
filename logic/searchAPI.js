class SearchAPI {
    constructor(database) {
        this.db = database;
        this.allowedProfileSortColumns = new Set(['last_used', 'created_at', 'name', 'id']);
        this.allowedSortOrders = new Set(['ASC', 'DESC']);
        this.allowedDateFields = new Set(['last_used', 'created_at']);
        this.allowedSearchFields = new Set(['Name', 'NameT']);
    }

    normalizeIdentifier(value, allowedValues, fallback) {
        return allowedValues.has(value) ? value : fallback;
    }

    searchProfiles(query, options = {}) {
        const {
            commune = null,
            limit = 50,
            offset = 0,
            sortBy = 'last_used',
            sortOrder = 'DESC'
        } = options;

        const safeSortBy = this.normalizeIdentifier(sortBy, this.allowedProfileSortColumns, 'last_used');
        const safeSortOrder = this.normalizeIdentifier(String(sortOrder).toUpperCase(), this.allowedSortOrders, 'DESC');

        // Tách query thành các từ riêng biệt
        const searchTerms = query.trim().split(/\s+/).filter(term => term.length > 0);
        
        if (searchTerms.length === 0) {
            // Nếu không có từ khóa, trả về tất cả
            let sql = `
                SELECT
                    p.id,
                    p.name as profile_name,
                    c.name as commune_name,
                    p.created_at,
                    p.last_used,
                    COUNT(dg.id) as data_count
                FROM profiles p
                JOIN communes c ON p.commune_id = c.id
                LEFT JOIN data_groups dg ON dg.profile_id = p.id
            `;
            const params = [];
            if (commune) {
                sql += ` WHERE c.name = ?`;
                params.push(commune);
            }
            sql += ` GROUP BY p.id ORDER BY p.${safeSortBy} ${safeSortOrder} LIMIT ? OFFSET ?`;
            params.push(limit, offset);
            return this.db.db.prepare(sql).all(...params);
        }

        // Tạo điều kiện WHERE cho mỗi từ
        const whereConditions = searchTerms.map(() => `p.name LIKE ?`).join(' AND ');
        
        let sql = `
            SELECT
                p.id,
                p.name as profile_name,
                c.name as commune_name,
                p.created_at,
                p.last_used,
                COUNT(dg.id) as data_count
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            LEFT JOIN data_groups dg ON dg.profile_id = p.id
            WHERE ${whereConditions}
        `;
        
        const params = searchTerms.map(term => `%${term}%`);
        
        if (commune) {
            sql += ` AND c.name = ?`;
            params.push(commune);
        }
        sql += ` GROUP BY p.id ORDER BY p.${safeSortBy} ${safeSortOrder} LIMIT ? OFFSET ?`;
        params.push(limit, offset);
        return this.db.db.prepare(sql).all(...params);
    }

    searchPeople(query, options = {}) {
        const {
            commune = null,
            fields = ['Name', 'NameT'],
            limit = 50
        } = options;
        const safeFields = fields.filter(field => this.allowedSearchFields.has(field));
        const effectiveFields = safeFields.length > 0 ? safeFields : ['Name', 'NameT'];
        const fieldConditions = effectiveFields.map(field => `json_extract(dg.data, '$.${field}') LIKE ?`).join(' OR ');
        let sql = `
            SELECT 
                p.id as profile_id,
                p.name as profile_name,
                c.name as commune_name,
                dg.group_key,
                dg.data
            FROM data_groups dg
            JOIN profiles p ON dg.profile_id = p.id
            JOIN communes c ON p.commune_id = c.id
            WHERE dg.group_type LIKE 'MEN%'
            AND (${fieldConditions})
        `;

        const params = effectiveFields.map(() => `%${query}%`);
        if (commune) {
            sql += ` AND c.name = ?`;
            params.push(commune);
        }
        sql += ` LIMIT ?`;
        params.push(limit);
        const results = this.db.db.prepare(sql).all(...params);
        return results.map(row => ({ ...row, data: JSON.parse(row.data) }));
    }

    searchByDateRange(startDate, endDate, options = {}) {
        const {
            commune = null,
            dateField = 'last_used',
            limit = 50
        } = options;

        const safeDateField = this.normalizeIdentifier(dateField, this.allowedDateFields, 'last_used');

        let sql = `
            SELECT 
                p.*, 
                c.name as commune_name
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            WHERE p.${safeDateField} BETWEEN ? AND ?
        `;
        const params = [startDate, endDate];
        if (commune) {
            sql += ` AND c.name = ?`;
            params.push(commune);
        }
        sql += ` ORDER BY p.${safeDateField} DESC LIMIT ?`;
        params.push(limit);
        return this.db.db.prepare(sql).all(...params);
    }

    searchByDataGroups(groupTypes, options = {}) {
        const {
            commune = null,
            matchAll = true,
            limit = 50
        } = options;
        const placeholders = groupTypes.map(() => '?').join(',');
        let sql = `
            SELECT 
                p.*,
                c.name as commune_name,
                GROUP_CONCAT(DISTINCT dg.group_type) as group_types
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            JOIN data_groups dg ON p.id = dg.profile_id
            WHERE dg.group_type IN (${placeholders})
        `;

        const params = [...groupTypes];
        if (commune) {
            sql += ` AND c.name = ?`;
            params.push(commune);
        }

        sql += ` GROUP BY p.id`;
        if (matchAll) {
            sql += ` HAVING COUNT(DISTINCT dg.group_type) = ?`;
            params.push(groupTypes.length);
        }
        sql += ` LIMIT ?`;
        params.push(limit);
        return this.db.db.prepare(sql).all(...params);
    }

    getStatsByCommune() {
        const sql = `
            SELECT 
                c.name as commune,
                COUNT(DISTINCT p.id) as profile_count,
                COUNT(DISTINCT dg.id) as data_group_count,
                MAX(p.last_used) as last_activity
            FROM communes c
            LEFT JOIN profiles p ON c.id = p.commune_id
            LEFT JOIN data_groups dg ON p.id = dg.profile_id
            GROUP BY c.id
            ORDER BY profile_count DESC
        `;
        return this.db.db.prepare(sql).all();
    }

    getRecentProfiles(limit = 10, commune = null) {
        let sql = `
            SELECT
                p.*,
                c.name as commune_name,
                COUNT(dg.id) as data_count
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            LEFT JOIN data_groups dg ON dg.profile_id = p.id
        `;
        const params = [];
        if (commune) {
            sql += ` WHERE c.name = ?`;
            params.push(commune);
        }
        sql += ` GROUP BY p.id ORDER BY p.last_used DESC LIMIT ?`;
        params.push(limit);
        return this.db.db.prepare(sql).all(...params);
    }

    findDuplicates() {
        const sql = `
            SELECT 
                c.name as commune,
                p.name as profile_name,
                COUNT(*) as count,
                GROUP_CONCAT(p.id) as profile_ids
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            GROUP BY c.id, p.name
            HAVING COUNT(*) > 1
        `;
        return this.db.db.prepare(sql).all();
    }
}

module.exports = SearchAPI;