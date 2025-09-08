/**
 * Modular Search Strategies for Outreach Prospect Search
 * Each strategy implements a specific search approach with standardized interface
 */

class SearchStrategy {
  constructor(name, priority = 50) {
    this.name = name;
    this.priority = priority;
    this.successRate = 0;
    this.executionCount = 0;
  }

  async execute(prospect, outreachClient, options = {}) {
    throw new Error('Strategy must implement execute method');
  }

  updateMetrics(success) {
    this.executionCount++;
    if (success) {
      this.successRate = ((this.successRate * (this.executionCount - 1)) + 1) / this.executionCount;
    } else {
      this.successRate = (this.successRate * (this.executionCount - 1)) / this.executionCount;
    }
  }

  calculateConfidence(matches, inputData) {
    if (!matches || matches.length === 0) return 0;
    
    let confidence = 0;
    const match = matches[0];
    
    // Name matching confidence
    if (inputData.firstName && match.attributes?.firstName) {
      const firstNameMatch = this.normalizeString(inputData.firstName) === this.normalizeString(match.attributes.firstName);
      confidence += firstNameMatch ? 0.3 : 0.1;
    }
    
    if (inputData.lastName && match.attributes?.lastName) {
      const lastNameMatch = this.normalizeString(inputData.lastName) === this.normalizeString(match.attributes.lastName);
      confidence += lastNameMatch ? 0.3 : 0.1;
    }
    
    // Company matching confidence
    if (inputData.company && match.attributes?.company) {
      const companyMatch = this.normalizeCompany(inputData.company) === this.normalizeCompany(match.attributes.company);
      confidence += companyMatch ? 0.2 : 0.05;
    }
    
    // Email matching confidence (highest weight)
    if (inputData.email && match.attributes?.emails?.length > 0) {
      const emailMatch = match.attributes.emails.some(e => 
        this.normalizeString(e) === this.normalizeString(inputData.email)
      );
      confidence += emailMatch ? 0.4 : 0;
    }
    
    // Title matching confidence
    if (inputData.title && match.attributes?.title) {
      const titleKeywords = this.extractKeywords(inputData.title);
      const matchTitleKeywords = this.extractKeywords(match.attributes.title);
      const overlap = titleKeywords.filter(k => matchTitleKeywords.includes(k)).length;
      const overlapRatio = overlap / Math.max(titleKeywords.length, 1);
      confidence += overlapRatio * 0.15;
    }
    
    return Math.min(confidence, 1.0);
  }

  normalizeString(str) {
    return str?.toLowerCase().trim() || '';
  }

  normalizeCompany(company) {
    if (!company) return '';
    return company
      .toLowerCase()
      .replace(/\b(inc|incorporated|llc|ltd|limited|corp|corporation|company|co)\b/g, '')
      .replace(/[^a-z0-9]/g, '')
      .trim();
  }

  extractKeywords(title) {
    if (!title) return [];
    const stopWords = ['of', 'and', 'the', 'at', 'in', 'for', 'to', 'a', 'an'];
    return title
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.includes(word));
  }

  formatResult(prospect, matches, strategy, confidence = null) {
    const calculatedConfidence = confidence !== null ? confidence : this.calculateConfidence(matches, prospect);
    
    if (matches.length === 0) {
      return {
        inputData: prospect,
        status: 'not_found',
        confidence: 0,
        matchedProspect: null,
        candidates: [],
        searchStrategy: strategy,
        attempts: 1
      };
    }
    
    if (matches.length === 1) {
      return {
        inputData: prospect,
        status: 'found',
        confidence: calculatedConfidence,
        matchedProspect: matches[0],
        candidates: [],
        searchStrategy: strategy,
        attempts: 1
      };
    }
    
    return {
      inputData: prospect,
      status: 'multiple_candidates',
      confidence: calculatedConfidence,
      matchedProspect: null,
      candidates: matches.slice(0, 5),
      searchStrategy: strategy,
      attempts: 1
    };
  }
}

// Strategy 1: Exact Name Match
class ExactNameStrategy extends SearchStrategy {
  constructor() {
    super('exact_name', 100);
  }

  async execute(prospect, outreachClient) {
    const params = {
      'page[size]': 10,
      'filter[firstName]': prospect.firstName,
      'filter[lastName]': prospect.lastName
    };

    const response = await outreachClient.get('/prospects', { params });
    const matches = response.data.data || [];
    
    const success = matches.length === 1;
    this.updateMetrics(success);
    
    return this.formatResult(prospect, matches, this.name);
  }
}

// Strategy 2: Name + Company Match
class NameCompanyStrategy extends SearchStrategy {
  constructor() {
    super('name_company', 90);
  }

  async execute(prospect, outreachClient) {
    if (!prospect.company) {
      return this.formatResult(prospect, [], this.name);
    }

    const params = {
      'page[size]': 10,
      'filter[firstName]': prospect.firstName,
      'filter[lastName]': prospect.lastName,
      'filter[company]': prospect.company
    };

    const response = await outreachClient.get('/prospects', { params });
    const matches = response.data.data || [];
    
    const success = matches.length === 1;
    this.updateMetrics(success);
    
    return this.formatResult(prospect, matches, this.name);
  }
}

// Strategy 3: Name + Account Match
class NameAccountStrategy extends SearchStrategy {
  constructor() {
    super('name_account', 85);
  }

  async execute(prospect, outreachClient) {
    if (!prospect.accountName) {
      return this.formatResult(prospect, [], this.name);
    }

    const params = {
      'page[size]': 10,
      'filter[firstName]': prospect.firstName,
      'filter[lastName]': prospect.lastName,
      'filter[account][name]': prospect.accountName
    };

    const response = await outreachClient.get('/prospects', { params });
    const matches = response.data.data || [];
    
    const success = matches.length === 1;
    this.updateMetrics(success);
    
    return this.formatResult(prospect, matches, this.name);
  }
}

// Strategy 4: Email Match (highest confidence)
class EmailStrategy extends SearchStrategy {
  constructor() {
    super('email', 95);
  }

  async execute(prospect, outreachClient) {
    if (!prospect.email) {
      return this.formatResult(prospect, [], this.name);
    }

    const params = {
      'page[size]': 5,
      'filter[emails]': prospect.email
    };

    const response = await outreachClient.get('/prospects', { params });
    const matches = response.data.data || [];
    
    const success = matches.length === 1;
    this.updateMetrics(success);
    
    // Email matches have higher confidence
    return this.formatResult(prospect, matches, this.name, matches.length === 1 ? 0.95 : 0.7);
  }
}

// Strategy 5: First Name + Company (broader search)
class FirstNameCompanyStrategy extends SearchStrategy {
  constructor() {
    super('firstname_company', 70);
  }

  async execute(prospect, outreachClient) {
    if (!prospect.company) {
      return this.formatResult(prospect, [], this.name);
    }

    const params = {
      'page[size]': 25,
      'filter[firstName]': prospect.firstName,
      'filter[company]': prospect.company
    };

    const response = await outreachClient.get('/prospects', { params });
    let matches = response.data.data || [];
    
    // Filter by last name similarity if multiple matches
    if (matches.length > 1 && prospect.lastName) {
      const lastNameLower = this.normalizeString(prospect.lastName);
      matches = matches.filter(m => 
        this.normalizeString(m.attributes?.lastName).includes(lastNameLower) ||
        lastNameLower.includes(this.normalizeString(m.attributes?.lastName))
      );
    }
    
    const success = matches.length === 1;
    this.updateMetrics(success);
    
    return this.formatResult(prospect, matches, this.name);
  }
}

// Strategy 6: Last Name + Company (alternative broader search)
class LastNameCompanyStrategy extends SearchStrategy {
  constructor() {
    super('lastname_company', 70);
  }

  async execute(prospect, outreachClient) {
    if (!prospect.company) {
      return this.formatResult(prospect, [], this.name);
    }

    const params = {
      'page[size]': 25,
      'filter[lastName]': prospect.lastName,
      'filter[company]': prospect.company
    };

    const response = await outreachClient.get('/prospects', { params });
    let matches = response.data.data || [];
    
    // Filter by first name similarity if multiple matches
    if (matches.length > 1 && prospect.firstName) {
      const firstNameLower = this.normalizeString(prospect.firstName);
      matches = matches.filter(m => 
        this.normalizeString(m.attributes?.firstName).includes(firstNameLower) ||
        firstNameLower.includes(this.normalizeString(m.attributes?.firstName))
      );
    }
    
    const success = matches.length === 1;
    this.updateMetrics(success);
    
    return this.formatResult(prospect, matches, this.name);
  }
}

// Strategy 7: Title Keywords Match
class TitleKeywordStrategy extends SearchStrategy {
  constructor() {
    super('title_keywords', 60);
  }

  async execute(prospect, outreachClient) {
    if (!prospect.title) {
      return this.formatResult(prospect, [], this.name);
    }

    const keywords = this.extractKeywords(prospect.title);
    if (keywords.length === 0) {
      return this.formatResult(prospect, [], this.name);
    }

    // Search with primary keyword
    const params = {
      'page[size]': 50,
      'filter[title]': keywords[0]
    };

    if (prospect.company) {
      params['filter[company]'] = prospect.company;
      params['page[size]'] = 25;
    }

    const response = await outreachClient.get('/prospects', { params });
    let matches = response.data.data || [];
    
    // Score matches based on name similarity
    if (matches.length > 0) {
      matches = this.scoreAndFilterByName(matches, prospect);
    }
    
    const success = matches.length === 1;
    this.updateMetrics(success);
    
    return this.formatResult(prospect, matches, this.name);
  }

  scoreAndFilterByName(matches, prospect) {
    const scored = matches.map(match => {
      let score = 0;
      
      if (prospect.firstName && match.attributes?.firstName) {
        const firstNameSim = this.calculateSimilarity(
          this.normalizeString(prospect.firstName),
          this.normalizeString(match.attributes.firstName)
        );
        score += firstNameSim * 0.5;
      }
      
      if (prospect.lastName && match.attributes?.lastName) {
        const lastNameSim = this.calculateSimilarity(
          this.normalizeString(prospect.lastName),
          this.normalizeString(match.attributes.lastName)
        );
        score += lastNameSim * 0.5;
      }
      
      return { match, score };
    });
    
    // Filter matches with score > 0.3 and sort by score
    return scored
      .filter(s => s.score > 0.3)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(s => s.match);
  }

  calculateSimilarity(str1, str2) {
    if (str1 === str2) return 1;
    if (!str1 || !str2) return 0;
    
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;
    
    if (longer.includes(shorter)) return shorter.length / longer.length;
    
    // Simple character overlap ratio
    const set1 = new Set(str1.split(''));
    const set2 = new Set(str2.split(''));
    const intersection = [...set1].filter(c => set2.has(c));
    
    return intersection.length / Math.max(set1.size, set2.size);
  }
}

// Strategy 8: Domain-based Email Search
class DomainStrategy extends SearchStrategy {
  constructor() {
    super('domain_search', 65);
  }

  async execute(prospect, outreachClient) {
    if (!prospect.email || !prospect.email.includes('@')) {
      return this.formatResult(prospect, [], this.name);
    }

    const domain = prospect.email.split('@')[1];
    
    // Search by domain and name
    const params = {
      'page[size]': 25,
      'filter[emails]': `*@${domain}`
    };

    if (prospect.firstName) {
      params['filter[firstName]'] = prospect.firstName;
    }

    const response = await outreachClient.get('/prospects', { params });
    let matches = response.data.data || [];
    
    // Further filter by last name if we have it
    if (matches.length > 1 && prospect.lastName) {
      const lastNameLower = this.normalizeString(prospect.lastName);
      matches = matches.filter(m => 
        this.normalizeString(m.attributes?.lastName) === lastNameLower
      );
    }
    
    const success = matches.length === 1;
    this.updateMetrics(success);
    
    return this.formatResult(prospect, matches, this.name);
  }
}

// Strategy Manager
class SearchStrategyManager {
  constructor() {
    this.strategies = [
      new EmailStrategy(),
      new ExactNameStrategy(),
      new NameCompanyStrategy(),
      new NameAccountStrategy(),
      new FirstNameCompanyStrategy(),
      new LastNameCompanyStrategy(),
      new TitleKeywordStrategy(),
      new DomainStrategy()
    ];
    
    this.cache = new Map();
    this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
  }

  getCacheKey(prospect) {
    return `${prospect.firstName}_${prospect.lastName}_${prospect.company}_${prospect.email}`.toLowerCase();
  }

  getCachedResult(prospect) {
    const key = this.getCacheKey(prospect);
    const cached = this.cache.get(key);
    
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.result;
    }
    
    if (cached) {
      this.cache.delete(key);
    }
    
    return null;
  }

  setCachedResult(prospect, result) {
    const key = this.getCacheKey(prospect);
    this.cache.set(key, {
      result,
      timestamp: Date.now()
    });
    
    // Cleanup old cache entries
    if (this.cache.size > 1000) {
      const entries = Array.from(this.cache.entries());
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
      entries.slice(0, 100).forEach(([key]) => this.cache.delete(key));
    }
  }

  getOptimalStrategies(prospect, options = {}) {
    const { fastMode = false, priorityOverride = null } = options;
    
    // Create strategy priority based on available data
    let strategiesToUse = [...this.strategies];
    
    // Adjust priorities based on input data
    strategiesToUse.forEach(strategy => {
      let adjustedPriority = strategy.priority;
      
      // Boost email strategy if email provided
      if (strategy.name === 'email' && prospect.email) {
        adjustedPriority += 20;
      }
      
      // Boost company strategies if company provided
      if ((strategy.name.includes('company') || strategy.name === 'name_company') && prospect.company) {
        adjustedPriority += 10;
      }
      
      // Boost account strategy if account provided
      if (strategy.name === 'name_account' && prospect.accountName) {
        adjustedPriority += 10;
      }
      
      // Reduce priority for title strategy if no title
      if (strategy.name === 'title_keywords' && !prospect.title) {
        adjustedPriority -= 50;
      }
      
      // Apply success rate adjustment
      adjustedPriority += strategy.successRate * 20;
      
      strategy.adjustedPriority = adjustedPriority;
    });
    
    // Sort by adjusted priority
    strategiesToUse.sort((a, b) => b.adjustedPriority - a.adjustedPriority);
    
    // In fast mode, only use top 3 strategies
    if (fastMode) {
      strategiesToUse = strategiesToUse.slice(0, 3);
    }
    
    // Apply priority override if provided
    if (priorityOverride) {
      strategiesToUse = this.applyPriorityOverride(strategiesToUse, priorityOverride);
    }
    
    return strategiesToUse;
  }

  applyPriorityOverride(strategies, override) {
    const overrideMap = new Map(override.map((name, index) => [name, index]));
    
    return strategies.sort((a, b) => {
      const aPriority = overrideMap.has(a.name) ? overrideMap.get(a.name) : 999;
      const bPriority = overrideMap.has(b.name) ? overrideMap.get(b.name) : 999;
      
      if (aPriority !== bPriority) {
        return aPriority - bPriority;
      }
      
      return b.adjustedPriority - a.adjustedPriority;
    });
  }

  async executeSearch(prospect, outreachClient, options = {}) {
    const {
      useCache = true,
      fastMode = false,
      includeAlternatives = true,
      matchThreshold = 0.7,
      parallel = false
    } = options;
    
    // Check cache first
    if (useCache) {
      const cached = this.getCachedResult(prospect);
      if (cached) {
        cached.fromCache = true;
        return cached;
      }
    }
    
    const strategies = this.getOptimalStrategies(prospect, { fastMode });
    let attempts = 0;
    let bestResult = null;
    
    if (parallel && strategies.length > 1) {
      // Execute top 3 strategies in parallel
      const parallelStrategies = strategies.slice(0, 3);
      const results = await Promise.allSettled(
        parallelStrategies.map(s => s.execute(prospect, outreachClient))
      );
      
      attempts = parallelStrategies.length;
      
      // Find best result from parallel execution
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value) {
          const res = result.value;
          if (res.status === 'found' && res.confidence >= matchThreshold) {
            bestResult = res;
            break;
          }
          if (!bestResult || res.confidence > bestResult.confidence) {
            bestResult = res;
          }
        }
      }
      
      // If no good result from parallel, continue with remaining strategies
      if (!bestResult || (bestResult.status !== 'found' && bestResult.confidence < matchThreshold)) {
        for (let i = 3; i < strategies.length; i++) {
          attempts++;
          try {
            const result = await strategies[i].execute(prospect, outreachClient);
            
            if (result.status === 'found' && result.confidence >= matchThreshold) {
              bestResult = result;
              break;
            }
            
            if (!bestResult || result.confidence > bestResult.confidence) {
              bestResult = result;
            }
          } catch (error) {
            console.warn(`Strategy ${strategies[i].name} failed:`, error.message);
          }
        }
      }
    } else {
      // Sequential execution
      for (const strategy of strategies) {
        attempts++;
        try {
          const result = await strategy.execute(prospect, outreachClient);
          
          if (result.status === 'found' && result.confidence >= matchThreshold) {
            bestResult = result;
            break;
          }
          
          if (result.status === 'multiple_candidates' && includeAlternatives) {
            if (!bestResult || result.confidence > bestResult.confidence) {
              bestResult = result;
            }
          }
          
          if (!bestResult && result.status !== 'not_found') {
            bestResult = result;
          }
        } catch (error) {
          console.warn(`Strategy ${strategy.name} failed:`, error.message);
        }
      }
    }
    
    // Default result if nothing found
    if (!bestResult) {
      bestResult = {
        inputData: prospect,
        status: 'not_found',
        confidence: 0,
        matchedProspect: null,
        candidates: [],
        searchStrategy: 'exhausted',
        attempts
      };
    } else {
      bestResult.attempts = attempts;
    }
    
    // Cache the result
    if (useCache) {
      this.setCachedResult(prospect, bestResult);
    }
    
    return bestResult;
  }

  async executeBulkSearch(prospects, outreachClient, options = {}) {
    const {
      concurrency = 10,
      fastMode = false,
      progressCallback = null
    } = options;
    
    const results = [];
    let processedCount = 0;
    
    // Process in batches for controlled concurrency
    for (let i = 0; i < prospects.length; i += concurrency) {
      const batch = prospects.slice(i, i + concurrency);
      
      const batchPromises = batch.map(prospect =>
        this.executeSearch(prospect, outreachClient, { ...options, fastMode })
      );
      
      const batchResults = await Promise.allSettled(batchPromises);
      
      batchResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          results.push({
            inputData: batch[index],
            status: 'error',
            confidence: 0,
            matchedProspect: null,
            candidates: [],
            searchStrategy: 'error',
            attempts: 0,
            error: result.reason?.message || 'Unknown error'
          });
        }
      });
      
      processedCount += batch.length;
      
      if (progressCallback) {
        progressCallback(processedCount, prospects.length);
      }
    }
    
    return results;
  }

  getMetrics() {
    return this.strategies.map(s => ({
      name: s.name,
      priority: s.priority,
      successRate: s.successRate,
      executionCount: s.executionCount
    }));
  }

  resetMetrics() {
    this.strategies.forEach(s => {
      s.successRate = 0;
      s.executionCount = 0;
    });
  }
}

module.exports = {
  SearchStrategy,
  SearchStrategyManager,
  ExactNameStrategy,
  NameCompanyStrategy,
  NameAccountStrategy,
  EmailStrategy,
  FirstNameCompanyStrategy,
  LastNameCompanyStrategy,
  TitleKeywordStrategy,
  DomainStrategy
};