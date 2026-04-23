class SearchAPI {
    constructor(database) {
        this.db = database;
    }

    searchProfiles(query, options = {}) {
        const {
            commune = null,
            limit = 50,
            offset = 0,
            sortBy = 'last_used',
            sortOrder = 'DESC'
        } = options;

        let sql = `
            SELECT 
                p.id,
                p.name as profile_name,
                c.name as commune_name,
                p.created_at,
                p.last_used,
                (SELECT COUNT(*) FROM data_groups WHERE profile_id = p.id) as data_count
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            WHERE p.name LIKE ?
        `;

        const params = [`%${query}%`];

        if (commune) {
            sql += ` AND c.name = ?`;
            params.push(commune);
        }

        sql += ` ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        return this.db.db.prepare(sql).all(...params);
    }

    searchPeople(query, options = {}) {
        const {
            commune = null,
            fields = ['Name', 'NameT', 'CCCD', 'Address'],
            limit = 50
        } = options;

        const fieldConditions = fields.map(field => 
            `json_extract(dg.data, '$.${field}') LIKE ?`
        ).join(' OR ');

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

        const params = fields.map(() => `%${query}%`);

        if (commune) {
            sql += ` AND c.name = ?`;
            params.push(commune);
        }

        sql += ` LIMIT ?`;
        params.push(limit);
        const results = this.db.db.prepare(sql).all(...params);
        return results.map(row => ({
            ...row,
            data: JSON.parse(row.data)
        }));
    }

    searchByDateRange(startDate, endDate, options = {}) {
        const {
            commune = null,
            dateField = 'last_used',
            limit = 50
        } = options;

        let sql = `
            SELECT 
                p.*,
                c.name as commune_name
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            WHERE p.${dateField} BETWEEN ? AND ?
        `;

        const params = [startDate, endDate];

        if (commune) {
            sql += ` AND c.name = ?`;
            params.push(commune);
        }

        sql += ` ORDER BY p.${dateField} DESC LIMIT ?`;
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

    searchByAddress(query, options = {}) {
        const {
            commune = null,
            limit = 50
        } = options;

        let sql = `
            SELECT DISTINCT
                p.id as profile_id,
                p.name as profile_name,
                c.name as commune_name,
                dg.group_key,
                json_extract(dg.data, '$.Address') as address,
                json_extract(dg.data, '$.AddressD') as addressD
            FROM data_groups dg
            JOIN profiles p ON dg.profile_id = p.id
            JOIN communes c ON p.commune_id = c.id
            WHERE (
                json_extract(dg.data, '$.Address') LIKE ?
                OR json_extract(dg.data, '$.AddressD') LIKE ?
            )
        `;

        const params = [`%${query}%`, `%${query}%`];

        if (commune) {
            sql += ` AND c.name = ?`;
            params.push(commune);
        }

        sql += ` LIMIT ?`;
        params.push(limit);
        return this.db.db.prepare(sql).all(...params);
    }

    searchByCCCD(cccd) {
        const cleanCCCD = cccd.replace(/\./g, '');
        const sql = `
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
            AND (
                json_extract(dg.data, '$.CCCD') LIKE ?
                OR REPLACE(json_extract(dg.data, '$.CCCD'), '.', '') LIKE ?
            )
        `;

        const results = this.db.db.prepare(sql).all(`%${cccd}%`, `%${cleanCCCD}%`);
        
        return results.map(row => ({
            ...row,
            data: JSON.parse(row.data)
        }));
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
                (SELECT COUNT(*) FROM data_groups WHERE profile_id = p.id) as data_count
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
        `;
        const params = [];
        if (commune) {
            sql += ` WHERE c.name = ?`;
            params.push(commune);
        }
        sql += ` ORDER BY p.last_used DESC LIMIT ?`;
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

    advancedSearch(criteria) {
        const {
            profileName = null,
            commune = null,
            personName = null,
            cccd = null,
            address = null,
            dateFrom = null,
            dateTo = null,
            hasDataGroups = null,
            limit = 50,
            offset = 0
        } = criteria;

        let sql = `
            SELECT DISTINCT
                p.id,
                p.name as profile_name,
                c.name as commune_name,
                p.created_at,
                p.last_used
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
        `;

        const conditions = [];
        const params = [];

        if (personName || cccd || address || hasDataGroups) {
            sql += ` LEFT JOIN data_groups dg ON p.id = dg.profile_id`;
        }

        if (profileName) {
            conditions.push(`p.name LIKE ?`);
            params.push(`%${profileName}%`);
        }

        if (commune) {
            conditions.push(`c.name = ?`);
            params.push(commune);
        }

        if (personName) {
            conditions.push(`(
                json_extract(dg.data, '$.Name') LIKE ? OR
                json_extract(dg.data, '$.NameT') LIKE ?
            )`);
            params.push(`%${personName}%`, `%${personName}%`);
        }

        if (cccd) {
            const cleanCCCD = cccd.replace(/\./g, '');
            conditions.push(`(
                json_extract(dg.data, '$.CCCD') LIKE ? OR
                REPLACE(json_extract(dg.data, '$.CCCD'), '.', '') LIKE ?
            )`);
            params.push(`%${cccd}%`, `%${cleanCCCD}%`);
        }

        if (address) {
            conditions.push(`(
                json_extract(dg.data, '$.Address') LIKE ? OR
                json_extract(dg.data, '$.AddressD') LIKE ?
            )`);
            params.push(`%${address}%`, `%${address}%`);
        }

        if (dateFrom) {
            conditions.push(`p.last_used >= ?`);
            params.push(dateFrom);
        }
        if (dateTo) {
            conditions.push(`p.last_used <= ?`);
            params.push(dateTo);
        }

        if (hasDataGroups && hasDataGroups.length > 0) {
            const placeholders = hasDataGroups.map(() => '?').join(',');
            conditions.push(`dg.group_type IN (${placeholders})`);
            params.push(...hasDataGroups);
        }

        if (conditions.length > 0) {
            sql += ` WHERE ${conditions.join(' AND ')}`;
        }
        sql += ` ORDER BY p.last_used DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);
        return this.db.db.prepare(sql).all(...params);
    }
}

module.exports = SearchAPI;
