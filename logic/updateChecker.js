const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

class UpdateChecker {
  constructor(options = {}) {
    this.owner = options.owner || 'LuuTung0102';
    this.repo = options.repo || 'TheWord';
    this.currentVersion = options.currentVersion || '1.0.0';
    this.checkInterval = options.checkInterval || 24 * 60 * 60 * 1000; // 24 giờ
    this.userDataDir = options.userDataDir;
    this.targetBranch = options.targetBranch || 'quy'; // Nhánh để lấy phiên bản
    this.token = options.token || null; // GitHub Personal Access Token (cho private repo)
    this.downloadLink = options.downloadLink || null; // Link download cố định
  }

  getUpdatePrefsPath() {
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    const appDir = path.join(localAppData, 'TheWord', 'user-data');
    if (!fs.existsSync(appDir)) {
      fs.mkdirSync(appDir, { recursive: true });
    }
    return path.join(appDir, 'update-prefs.json');
  }

  readPreferences() {
    try {
      const prefsPath = this.getUpdatePrefsPath();
      if (!fs.existsSync(prefsPath)) {
        return {
          lastCheckTime: 0,
          skippedVersion: null
        };
      }
      return JSON.parse(fs.readFileSync(prefsPath, 'utf8'));
    } catch (error) {
      console.warn('Failed to read update preferences:', error);
      return {
        lastCheckTime: 0,
        skippedVersion: null
      };
    }
  }

  savePreferences(prefs) {
    try {
      const prefsPath = this.getUpdatePrefsPath();
      fs.writeFileSync(prefsPath, JSON.stringify(prefs, null, 2), 'utf8');
    } catch (error) {
      console.error('Failed to save update preferences:', error);
    }
  }


  compareVersions(v1, v2) {
    const cleanV1 = String(v1).replace(/^v/, '');
    const cleanV2 = String(v2).replace(/^v/, '');
    const parts1 = cleanV1.split('.').map(n => parseInt(n) || 0);
    const parts2 = cleanV2.split('.').map(n => parseInt(n) || 0);
    const maxLength = Math.max(parts1.length, parts2.length);
    
    for (let i = 0; i < maxLength; i++) {
      const num1 = parts1[i] || 0;
      const num2 = parts2[i] || 0;
      
      if (num1 > num2) return 1;
      if (num1 < num2) return -1;
    }
    
    return 0;
  }

  fetchLatestRelease() {
    return new Promise((resolve, reject) => {
      const headers = {
        'User-Agent': 'TheWord-App',
        'Accept': 'application/vnd.github.v3+json'
      };

      // Thêm Authorization header nếu có token (cho private repo)
      if (this.token) {
        headers['Authorization'] = `token ${this.token}`;
      }

      const options = {
        hostname: 'api.github.com',
        path: `/repos/${this.owner}/${this.repo}/releases`,
        method: 'GET',
        headers: headers,
        timeout: 10000
      };

      const req = https.request(options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            if (res.statusCode === 200) {
              const releases = JSON.parse(data);
              
              if (!releases || releases.length === 0) {
                resolve(null);
                return;
              }

              // Lọc releases từ nhánh target
              const branchReleases = releases.filter(release => {
                // Kiểm tra target_commitish khớp với branch
                if (release.target_commitish === this.targetBranch) {
                  return true;
                }
                
                // Fallback: check tag name có prefix branch không
                if (release.tag_name) {
                  const tagLower = release.tag_name.toLowerCase();
                  const branchLower = this.targetBranch.toLowerCase();
                  return tagLower.startsWith(`${branchLower}-`) ||
                         tagLower.startsWith(`${branchLower}_`);
                }
                
                return false;
              });

              if (branchReleases.length === 0) {
                console.log(`No releases found from branch '${this.targetBranch}', using latest release`);
                resolve(releases[0]); // GitHub trả về theo thứ tự mới nhất
                return;
              }

              // Sắp xếp theo published_at để lấy mới nhất
              branchReleases.sort((a, b) => {
                return new Date(b.published_at) - new Date(a.published_at);
              });

              resolve(branchReleases[0]);
            } else if (res.statusCode === 404) {
              resolve(null);
            } else if (res.statusCode === 403) {
              // Rate limit hit - GitHub API giới hạn request
              console.warn('GitHub API rate limit exceeded. Update check will retry later.');
              resolve(null);
            } else {
              reject(new Error(`GitHub API returned status ${res.statusCode}`));
            }
          } catch (error) {
            reject(error);
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });

      req.end();
    });
  }

  async checkForUpdates() {
    try {
      const prefs = this.readPreferences();
      const now = Date.now();
      if (now - prefs.lastCheckTime < this.checkInterval) {
        console.log('Update check skipped (recently checked)');
        return null;
      }

      console.log('Checking for updates...');
      const release = await this.fetchLatestRelease();
      prefs.lastCheckTime = now;
      this.savePreferences(prefs);

      if (!release) {
        console.log('No releases found on GitHub');
        return null;
      }

      const latestVersion = release.tag_name || release.name;
      const comparison = this.compareVersions(latestVersion, this.currentVersion);
      
      if (comparison > 0) {
        if (prefs.skippedVersion === latestVersion) {
          console.log(`Update ${latestVersion} was skipped by user`);
          return null;
        }

        console.log(`New version available: ${latestVersion} (current: ${this.currentVersion})`);
        
        // Ưu tiên: 1. Link cố định, 2. Link trong body, 3. Link GitHub
        let downloadUrl = this.downloadLink || release.html_url;
        
        // Nếu không có link cố định, tìm trong release body
        if (!this.downloadLink) {
          const body = release.body || '';
          // Tìm link Google Drive, OneDrive, hoặc Dropbox trong description
          const driveMatch = body.match(/https:\/\/drive\.google\.com\/[^\s)]+/i);
          const oneDriveMatch = body.match(/https:\/\/1drv\.ms\/[^\s)]+/i);
          const dropboxMatch = body.match(/https:\/\/(www\.)?dropbox\.com\/[^\s)]+/i);
          
          if (driveMatch) {
            downloadUrl = driveMatch[0];
          } else if (oneDriveMatch) {
            downloadUrl = oneDriveMatch[0];
          } else if (dropboxMatch) {
            downloadUrl = dropboxMatch[0];
          }
        }
        
        return {
          version: latestVersion,
          currentVersion: this.currentVersion,
          name: release.name,
          body: release.body,
          htmlUrl: downloadUrl, // Sử dụng link public
          publishedAt: release.published_at,
          assets: release.assets || []
        };
      } else {
        console.log('App is up to date');
        return null;
      }
    } catch (error) {
      console.error('Failed to check for updates:', error.message);
      return null;
    }
  }

  skipVersion(version) {
    const prefs = this.readPreferences();
    prefs.skippedVersion = version;
    this.savePreferences(prefs);
  }

  resetSkippedVersion() {
    const prefs = this.readPreferences();
    prefs.skippedVersion = null;
    this.savePreferences(prefs);
  }

  async forceCheck() {
    const prefs = this.readPreferences();
    prefs.lastCheckTime = 0;
    this.savePreferences(prefs);
    return this.checkForUpdates();
  }
}

module.exports = UpdateChecker;
