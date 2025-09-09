/**
 * Name Matching Module
 * Implements various string matching algorithms for fuzzy name matching
 */

class NameMatcher {
  constructor() {
    // Phonetic encoding maps for Soundex-like algorithm
    this.phoneticMap = {
      'b': '1', 'f': '1', 'p': '1', 'v': '1',
      'c': '2', 'g': '2', 'j': '2', 'k': '2', 'q': '2', 's': '2', 'x': '2', 'z': '2',
      'd': '3', 't': '3',
      'l': '4',
      'm': '5', 'n': '5',
      'r': '6'
    };
  }

  /**
   * Calculate Levenshtein distance between two strings
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} Edit distance
   */
  levenshteinDistance(str1, str2) {
    if (!str1 || !str2) return Math.max(str1?.length || 0, str2?.length || 0);
    
    const s1 = str1.toLowerCase();
    const s2 = str2.toLowerCase();
    
    if (s1 === s2) return 0;
    
    const len1 = s1.length;
    const len2 = s2.length;
    
    // Create a 2D array for dynamic programming
    const matrix = Array(len1 + 1).fill(null).map(() => Array(len2 + 1).fill(0));
    
    // Initialize first row and column
    for (let i = 0; i <= len1; i++) matrix[i][0] = i;
    for (let j = 0; j <= len2; j++) matrix[0][j] = j;
    
    // Fill the matrix
    for (let i = 1; i <= len1; i++) {
      for (let j = 1; j <= len2; j++) {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,     // Deletion
          matrix[i][j - 1] + 1,     // Insertion
          matrix[i - 1][j - 1] + cost // Substitution
        );
      }
    }
    
    return matrix[len1][len2];
  }

  /**
   * Calculate normalized Levenshtein similarity (0-1 scale)
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} Similarity score (0-1)
   */
  levenshteinSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;
    
    const distance = this.levenshteinDistance(str1, str2);
    const maxLength = Math.max(str1.length, str2.length);
    
    if (maxLength === 0) return 1;
    
    return 1 - (distance / maxLength);
  }

  /**
   * Jaro similarity algorithm
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} Similarity score (0-1)
   */
  jaroSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;
    
    const s1 = str1.toLowerCase();
    const s2 = str2.toLowerCase();
    
    if (s1 === s2) return 1;
    
    const len1 = s1.length;
    const len2 = s2.length;
    
    // Maximum allowed distance
    const matchWindow = Math.floor(Math.max(len1, len2) / 2) - 1;
    
    if (matchWindow < 1) return 0;
    
    const s1Matches = new Array(len1).fill(false);
    const s2Matches = new Array(len2).fill(false);
    
    let matches = 0;
    let transpositions = 0;
    
    // Find matches
    for (let i = 0; i < len1; i++) {
      const start = Math.max(0, i - matchWindow);
      const end = Math.min(i + matchWindow + 1, len2);
      
      for (let j = start; j < end; j++) {
        if (s2Matches[j] || s1[i] !== s2[j]) continue;
        
        s1Matches[i] = true;
        s2Matches[j] = true;
        matches++;
        break;
      }
    }
    
    if (matches === 0) return 0;
    
    // Count transpositions
    let k = 0;
    for (let i = 0; i < len1; i++) {
      if (!s1Matches[i]) continue;
      
      while (!s2Matches[k]) k++;
      
      if (s1[i] !== s2[k]) transpositions++;
      k++;
    }
    
    return (matches / len1 + matches / len2 + (matches - transpositions / 2) / matches) / 3;
  }

  /**
   * Jaro-Winkler similarity (enhanced Jaro with prefix bonus)
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @param {number} prefixScale - Scaling factor for common prefix (default 0.1)
   * @returns {number} Similarity score (0-1)
   */
  jaroWinklerSimilarity(str1, str2, prefixScale = 0.1) {
    const jaroScore = this.jaroSimilarity(str1, str2);
    
    if (jaroScore < 0.7) return jaroScore;
    
    // Find common prefix (up to 4 characters)
    let prefix = 0;
    const maxPrefix = Math.min(str1.length, str2.length, 4);
    
    for (let i = 0; i < maxPrefix; i++) {
      if (str1[i].toLowerCase() === str2[i].toLowerCase()) {
        prefix++;
      } else {
        break;
      }
    }
    
    return jaroScore + (prefix * prefixScale * (1 - jaroScore));
  }

  /**
   * Soundex phonetic encoding
   * @param {string} str - String to encode
   * @returns {string} Soundex code
   */
  soundex(str) {
    if (!str) return '';
    
    const s = str.toUpperCase().replace(/[^A-Z]/g, '');
    if (s.length === 0) return '';
    
    let result = s[0];
    let prevCode = this.phoneticMap[s[0].toLowerCase()] || '0';
    
    for (let i = 1; i < s.length && result.length < 4; i++) {
      const code = this.phoneticMap[s[i].toLowerCase()] || '0';
      
      if (code !== '0' && code !== prevCode) {
        result += code;
      }
      
      if (code !== '0') {
        prevCode = code;
      }
    }
    
    // Pad with zeros if needed
    while (result.length < 4) {
      result += '0';
    }
    
    return result;
  }

  /**
   * Metaphone phonetic encoding (simplified version)
   * @param {string} str - String to encode
   * @returns {string} Metaphone code
   */
  metaphone(str) {
    if (!str) return '';
    
    let word = str.toUpperCase().replace(/[^A-Z]/g, '');
    let result = '';
    let i = 0;
    
    // Handle initial letters
    if (word.startsWith('KN') || word.startsWith('GN') || word.startsWith('PN') || 
        word.startsWith('WR') || word.startsWith('PS')) {
      i = 1;
    }
    
    if (word[0] === 'X') {
      result = 'S';
      i = 1;
    }
    
    while (i < word.length && result.length < 6) {
      const char = word[i];
      const next = word[i + 1] || '';
      const prev = word[i - 1] || '';
      
      switch (char) {
        case 'A': case 'E': case 'I': case 'O': case 'U': case 'Y':
          if (i === 0) result += char;
          break;
          
        case 'B':
          if (i !== word.length - 1 || prev !== 'M') result += 'B';
          break;
          
        case 'C':
          if (next === 'H') {
            result += 'X';
            i++;
          } else if ((next === 'I' || next === 'E' || next === 'Y') && prev !== 'S') {
            result += 'S';
          } else {
            result += 'K';
          }
          break;
          
        case 'D':
          if (next === 'G' && (word[i + 2] === 'E' || word[i + 2] === 'I' || word[i + 2] === 'Y')) {
            result += 'J';
            i += 2;
          } else {
            result += 'T';
          }
          break;
          
        case 'F': result += 'F'; break;
        
        case 'G':
          if (next === 'H' && word[i + 2] !== 'T') {
            i++;
          } else if (next === 'N' && i === word.length - 2) {
            // Silent GN at end
          } else if (next === 'I' || next === 'E' || next === 'Y') {
            result += 'J';
          } else {
            result += 'K';
          }
          break;
          
        case 'H':
          if ((i === 0 || /[AEIOU]/.test(prev)) && /[AEIOU]/.test(next)) {
            result += 'H';
          }
          break;
          
        case 'J': result += 'J'; break;
        
        case 'K':
          if (i === 0 || prev !== 'C') result += 'K';
          break;
          
        case 'L': result += 'L'; break;
        case 'M': result += 'M'; break;
        case 'N': result += 'N'; break;
        
        case 'P':
          if (next === 'H') {
            result += 'F';
            i++;
          } else {
            result += 'P';
          }
          break;
          
        case 'Q': result += 'K'; break;
        case 'R': result += 'R'; break;
        
        case 'S':
          if (next === 'H') {
            result += 'X';
            i++;
          } else if (next === 'I' && (word[i + 2] === 'O' || word[i + 2] === 'A')) {
            result += 'X';
          } else {
            result += 'S';
          }
          break;
          
        case 'T':
          if (next === 'H') {
            result += '0';
            i++;
          } else if (next === 'I' && (word[i + 2] === 'O' || word[i + 2] === 'A')) {
            result += 'X';
          } else {
            result += 'T';
          }
          break;
          
        case 'V': result += 'F'; break;
        
        case 'W':
          if (/[AEIOU]/.test(next)) result += 'W';
          break;
          
        case 'X': result += 'KS'; break;
        
        case 'Y':
          if (/[AEIOU]/.test(next)) result += 'Y';
          break;
          
        case 'Z': result += 'S'; break;
      }
      
      i++;
    }
    
    return result;
  }

  /**
   * Check if two strings are phonetically similar
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @param {string} algorithm - 'soundex' or 'metaphone'
   * @returns {boolean} True if phonetically similar
   */
  phoneticMatch(str1, str2, algorithm = 'soundex') {
    if (!str1 || !str2) return false;
    
    if (algorithm === 'soundex') {
      return this.soundex(str1) === this.soundex(str2);
    } else if (algorithm === 'metaphone') {
      return this.metaphone(str1) === this.metaphone(str2);
    }
    
    return false;
  }

  /**
   * Calculate Dice coefficient (bigram similarity)
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} Similarity score (0-1)
   */
  diceCoefficient(str1, str2) {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;
    
    const s1 = str1.toLowerCase();
    const s2 = str2.toLowerCase();
    
    if (s1.length < 2 || s2.length < 2) return 0;
    
    // Generate bigrams
    const getBigrams = (str) => {
      const bigrams = new Set();
      for (let i = 0; i < str.length - 1; i++) {
        bigrams.add(str.substr(i, 2));
      }
      return bigrams;
    };
    
    const bigrams1 = getBigrams(s1);
    const bigrams2 = getBigrams(s2);
    
    // Count intersections
    let intersections = 0;
    for (const bigram of bigrams1) {
      if (bigrams2.has(bigram)) {
        intersections++;
      }
    }
    
    return (2 * intersections) / (bigrams1.size + bigrams2.size);
  }

  /**
   * Calculate N-gram similarity
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @param {number} n - N-gram size (default 3)
   * @returns {number} Similarity score (0-1)
   */
  ngramSimilarity(str1, str2, n = 3) {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;
    
    const s1 = str1.toLowerCase();
    const s2 = str2.toLowerCase();
    
    if (s1.length < n || s2.length < n) {
      return this.levenshteinSimilarity(s1, s2);
    }
    
    // Generate n-grams
    const getNgrams = (str) => {
      const ngrams = [];
      for (let i = 0; i <= str.length - n; i++) {
        ngrams.push(str.substr(i, n));
      }
      return ngrams;
    };
    
    const ngrams1 = getNgrams(s1);
    const ngrams2 = getNgrams(s2);
    
    // Count matches
    let matches = 0;
    const used = new Set();
    
    for (const ngram1 of ngrams1) {
      for (let j = 0; j < ngrams2.length; j++) {
        if (!used.has(j) && ngram1 === ngrams2[j]) {
          matches++;
          used.add(j);
          break;
        }
      }
    }
    
    return (2 * matches) / (ngrams1.length + ngrams2.length);
  }

  /**
   * Comprehensive name matching with multiple algorithms
   * @param {string} name1 - First name
   * @param {string} name2 - Second name
   * @param {Object} options - Matching options
   * @returns {Object} Match result with confidence scores
   */
  matchNames(name1, name2, options = {}) {
    const {
      threshold = 0.8,
      usePhonetic = true,
      useFuzzy = true,
      weights = {
        exact: 1.0,
        levenshtein: 0.9,
        jaroWinkler: 0.85,
        dice: 0.8,
        ngram: 0.75,
        phonetic: 0.7
      }
    } = options;
    
    const scores = {};
    let maxScore = 0;
    let matchType = 'none';
    
    // Exact match
    if (name1.toLowerCase() === name2.toLowerCase()) {
      return {
        match: true,
        confidence: 1.0,
        type: 'exact',
        scores: { exact: 1.0 }
      };
    }
    
    // Fuzzy matching
    if (useFuzzy) {
      scores.levenshtein = this.levenshteinSimilarity(name1, name2);
      scores.jaroWinkler = this.jaroWinklerSimilarity(name1, name2);
      scores.dice = this.diceCoefficient(name1, name2);
      scores.ngram = this.ngramSimilarity(name1, name2);
      
      // Find best fuzzy match
      for (const [method, score] of Object.entries(scores)) {
        const weightedScore = score * (weights[method] || 0.5);
        if (weightedScore > maxScore) {
          maxScore = weightedScore;
          matchType = method;
        }
      }
    }
    
    // Phonetic matching
    if (usePhonetic) {
      const soundexMatch = this.phoneticMatch(name1, name2, 'soundex');
      const metaphoneMatch = this.phoneticMatch(name1, name2, 'metaphone');
      
      if (soundexMatch || metaphoneMatch) {
        scores.phonetic = 1.0;
        const phoneticScore = weights.phonetic || 0.7;
        
        if (phoneticScore > maxScore) {
          maxScore = phoneticScore;
          matchType = 'phonetic';
        }
      }
    }
    
    // Determine if it's a match based on threshold
    const isMatch = maxScore >= threshold;
    
    return {
      match: isMatch,
      confidence: maxScore,
      type: matchType,
      scores: scores,
      threshold: threshold
    };
  }

  /**
   * Match full names (first + last) with intelligent comparison
   * @param {Object} name1 - First parsed name object
   * @param {Object} name2 - Second parsed name object
   * @param {Object} options - Matching options
   * @returns {Object} Match result
   */
  matchFullNames(name1, name2, options = {}) {
    const results = {
      firstName: { match: false, confidence: 0 },
      lastName: { match: false, confidence: 0 },
      overall: { match: false, confidence: 0 }
    };
    
    // Match first names
    if (name1.firstName && name2.firstName) {
      results.firstName = this.matchNames(name1.firstName, name2.firstName, options);
    }
    
    // Match last names
    if (name1.lastName && name2.lastName) {
      results.lastName = this.matchNames(name1.lastName, name2.lastName, options);
    }
    
    // Calculate overall confidence
    const firstWeight = 0.4;
    const lastWeight = 0.6;
    
    results.overall.confidence = 
      (results.firstName.confidence * firstWeight) + 
      (results.lastName.confidence * lastWeight);
    
    results.overall.match = results.overall.confidence >= (options.threshold || 0.7);
    
    // Determine match type
    if (results.firstName.type === 'exact' && results.lastName.type === 'exact') {
      results.overall.type = 'exact';
    } else if (results.firstName.match && results.lastName.match) {
      results.overall.type = 'fuzzy';
    } else if (results.firstName.type === 'phonetic' || results.lastName.type === 'phonetic') {
      results.overall.type = 'phonetic';
    } else {
      results.overall.type = 'partial';
    }
    
    return results;
  }
}

export default NameMatcher;