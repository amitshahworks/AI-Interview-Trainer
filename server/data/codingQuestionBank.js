const defineProblem = ({
  id,
  title,
  difficulty,
  topic,
  statement,
  constraints,
  functionName,
  signature,
  starterCode,
  cases,
  solve,
  timeComplexity,
  spaceComplexity,
}) => ({
  id,
  title,
  difficulty,
  topic,
  statement,
  constraints,
  functionName,
  signature,
  starterCode,
  examples: cases.slice(0, 2).map(({ input, expected }) => ({ input, output: expected })),
  practiceTests: cases,
  referenceSolution: solve,
  complexity: { time: timeComplexity, space: spaceComplexity },
});

const problems = [
  defineProblem({
    id: "array-two-sum",
    title: "Find a Pair of Target Indices",
    difficulty: "Easy",
    topic: "Arrays · Hash maps",
    statement: "Return the indices of the first pair of distinct values whose sum equals target. Return an empty array when no pair exists.",
    constraints: ["2 <= nums.length <= 10000", "Values and target are integers"],
    functionName: "twoSum",
    signature: "twoSum(nums, target)",
    starterCode: "function twoSum(nums, target) {\n  // Return two indices, or [] when no pair exists.\n}",
    cases: [
      { input: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { input: [[3, 2, 4], 6], expected: [1, 2] },
      { input: [[3, 3], 6], expected: [0, 1] },
    ],
    solve: (nums, target) => {
      const seen = new Map();
      for (let i = 0; i < nums.length; i += 1) {
        const other = target - nums[i];
        if (seen.has(other)) return [seen.get(other), i];
        if (!seen.has(nums[i])) seen.set(nums[i], i);
      }
      return [];
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "array-reverse",
    title: "Reverse an Array",
    difficulty: "Easy",
    topic: "Arrays · Two pointers",
    statement: "Return a new array containing the input values in reverse order without mutating the input.",
    constraints: ["0 <= nums.length <= 10000"],
    functionName: "reverseArray",
    signature: "reverseArray(nums)",
    starterCode: "function reverseArray(nums) {\n  // Return a reversed copy.\n}",
    cases: [
      { input: [[1, 2, 3]], expected: [3, 2, 1] },
      { input: [[]], expected: [] },
      { input: [[8]], expected: [8] },
    ],
    solve: (nums) => [...nums].reverse(),
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "array-maximum",
    title: "Find the Maximum Value",
    difficulty: "Easy",
    topic: "Arrays · Basic problem-solving",
    statement: "Return the largest number in an array. Return null for an empty array.",
    constraints: ["0 <= nums.length <= 10000"],
    functionName: "arrayMaximum",
    signature: "arrayMaximum(nums)",
    starterCode: "function arrayMaximum(nums) {\n  // Return the largest number, or null.\n}",
    cases: [
      { input: [[-4, 6, 2, 6]], expected: 6 },
      { input: [[-9, -2, -7]], expected: -2 },
      { input: [[]], expected: null },
    ],
    solve: (nums) => (nums.length ? nums.reduce((max, value) => Math.max(max, value)) : null),
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
  }),
  defineProblem({
    id: "array-merge-sorted",
    title: "Merge Two Sorted Arrays",
    difficulty: "Easy",
    topic: "Arrays · Sorting · Two pointers",
    statement: "Merge two non-decreasing arrays into one non-decreasing array.",
    constraints: ["Inputs are sorted in non-decreasing order", "0 <= combined length <= 20000"],
    functionName: "mergeSortedArrays",
    signature: "mergeSortedArrays(left, right)",
    starterCode: "function mergeSortedArrays(left, right) {\n  // Return one sorted array.\n}",
    cases: [
      { input: [[1, 3, 5], [2, 4, 6]], expected: [1, 2, 3, 4, 5, 6] },
      { input: [[], [0, 2]], expected: [0, 2] },
      { input: [[1, 1], [1]], expected: [1, 1, 1] },
    ],
    solve: (left, right) => {
      const result = [];
      let i = 0;
      let j = 0;
      while (i < left.length && j < right.length) {
        result.push(left[i] <= right[j] ? left[i++] : right[j++]);
      }
      return result.concat(left.slice(i), right.slice(j));
    },
    timeComplexity: "O(n + m)",
    spaceComplexity: "O(n + m)",
  }),
  defineProblem({
    id: "array-move-zeroes",
    title: "Move Zeroes to the End",
    difficulty: "Easy",
    topic: "Arrays · Two pointers",
    statement: "Return a new array with all zeroes moved to the end while preserving the order of non-zero values.",
    constraints: ["0 <= nums.length <= 10000"],
    functionName: "moveZeroes",
    signature: "moveZeroes(nums)",
    starterCode: "function moveZeroes(nums) {\n  // Preserve the order of non-zero values.\n}",
    cases: [
      { input: [[0, 1, 0, 3, 12]], expected: [1, 3, 12, 0, 0] },
      { input: [[0, 0]], expected: [0, 0] },
      { input: [[4, 2]], expected: [4, 2] },
    ],
    solve: (nums) => nums.filter((value) => value !== 0).concat(nums.filter((value) => value === 0)),
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "array-chunks",
    title: "Split an Array into Chunks",
    difficulty: "Easy",
    topic: "Arrays · Basic problem-solving",
    statement: "Split an array into consecutive chunks of at most size elements. A non-positive size returns an empty array.",
    constraints: ["0 <= nums.length <= 10000", "size is an integer"],
    functionName: "chunkArray",
    signature: "chunkArray(nums, size)",
    starterCode: "function chunkArray(nums, size) {\n  // Return an array of consecutive chunks.\n}",
    cases: [
      { input: [[1, 2, 3, 4, 5], 2], expected: [[1, 2], [3, 4], [5]] },
      { input: [[], 3], expected: [] },
      { input: [[1, 2], 0], expected: [] },
    ],
    solve: (nums, size) => {
      if (size <= 0) return [];
      const chunks = [];
      for (let i = 0; i < nums.length; i += size) chunks.push(nums.slice(i, i + size));
      return chunks;
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "string-character-counts",
    title: "Count Character Frequencies",
    difficulty: "Easy",
    topic: "Strings · Hash maps",
    statement: "Return an object mapping each Unicode character in text to its number of occurrences.",
    constraints: ["0 <= text.length <= 10000", "Characters are case-sensitive"],
    functionName: "characterCounts",
    signature: "characterCounts(text)",
    starterCode: "function characterCounts(text) {\n  // Return a character-to-count object.\n}",
    cases: [
      { input: ["banana"], expected: { b: 1, a: 3, n: 2 } },
      { input: ["aA"], expected: { a: 1, A: 1 } },
      { input: ["__proto__"], expected: { _: 4, p: 1, r: 1, o: 2, t: 1 } },
    ],
    solve: (text) => {
      const counts = new Map();
      for (const character of text) counts.set(character, (counts.get(character) || 0) + 1);
      return Object.fromEntries(counts);
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(k)",
  }),
  defineProblem({
    id: "string-first-unique",
    title: "Find the First Unique Character",
    difficulty: "Easy",
    topic: "Strings · Hash maps",
    statement: "Return the first character that occurs exactly once, or null if every character repeats.",
    constraints: ["0 <= text.length <= 10000", "Characters are case-sensitive"],
    functionName: "firstUniqueChar",
    signature: "firstUniqueChar(text)",
    starterCode: "function firstUniqueChar(text) {\n  // Return the first non-repeating character, or null.\n}",
    cases: [
      { input: ["swiss"], expected: "w" },
      { input: ["aabb"], expected: null },
      { input: ["z"], expected: "z" },
    ],
    solve: (text) => {
      const counts = new Map();
      for (const character of text) counts.set(character, (counts.get(character) || 0) + 1);
      return [...text].find((character) => counts.get(character) === 1) || null;
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(k)",
  }),
  defineProblem({
    id: "string-palindrome",
    title: "Check a Normalized Palindrome",
    difficulty: "Easy",
    topic: "Strings · Two pointers",
    statement: "Return whether text is a palindrome after ignoring non-alphanumeric ASCII characters and letter case.",
    constraints: ["0 <= text.length <= 10000"],
    functionName: "isPalindrome",
    signature: "isPalindrome(text)",
    starterCode: "function isPalindrome(text) {\n  // Ignore punctuation and letter case.\n}",
    cases: [
      { input: ["A man, a plan, a canal: Panama!"], expected: true },
      { input: ["interview"], expected: false },
      { input: ["..."], expected: true },
    ],
    solve: (text) => {
      const clean = text.toLowerCase().replace(/[^a-z0-9]/g, "");
      return clean === [...clean].reverse().join("");
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "string-vowel-count",
    title: "Count Vowels",
    difficulty: "Easy",
    topic: "Strings · Basic problem-solving",
    statement: "Count the English vowels a, e, i, o, and u in text, ignoring letter case.",
    constraints: ["0 <= text.length <= 10000"],
    functionName: "countVowels",
    signature: "countVowels(text)",
    starterCode: "function countVowels(text) {\n  // Count English vowels, case-insensitively.\n}",
    cases: [
      { input: ["Interview Practice"], expected: 7 },
      { input: ["rhythm"], expected: 0 },
      { input: ["AEIOU"], expected: 5 },
    ],
    solve: (text) => [...text.toLowerCase()].filter((character) => "aeiou".includes(character)).length,
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
  }),
  defineProblem({
    id: "search-linear",
    title: "Find the First Matching Value",
    difficulty: "Medium",
    topic: "Searching · Arrays",
    statement: "Return the first index of target in values, or -1 if it is absent.",
    constraints: ["0 <= values.length <= 100000"],
    functionName: "linearSearch",
    signature: "linearSearch(values, target)",
    starterCode: "function linearSearch(values, target) {\n  // Return the first matching index, or -1.\n}",
    cases: [
      { input: [[8, 3, 8], 8], expected: 0 },
      { input: [[1, 2, 3], 4], expected: -1 },
      { input: [[], 1], expected: -1 },
    ],
    solve: (values, target) => values.indexOf(target),
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
  }),
  defineProblem({
    id: "search-binary",
    title: "Binary Search",
    difficulty: "Medium",
    topic: "Searching · Arrays",
    statement: "Return the index of target in a sorted array, or -1 when absent. If duplicates exist, any matching index is acceptable.",
    constraints: ["Input is sorted in non-decreasing order", "0 <= values.length <= 100000"],
    functionName: "binarySearch",
    signature: "binarySearch(values, target)",
    starterCode: "function binarySearch(values, target) {\n  // Search a sorted array in logarithmic time.\n}",
    cases: [
      { input: [[1, 3, 5, 7, 9], 7], expected: 3 },
      { input: [[2, 4, 6], 5], expected: -1 },
      { input: [[], 2], expected: -1 },
    ],
    solve: (values, target) => {
      let left = 0;
      let right = values.length - 1;
      while (left <= right) {
        const middle = left + Math.floor((right - left) / 2);
        if (values[middle] === target) return middle;
        if (values[middle] < target) left = middle + 1;
        else right = middle - 1;
      }
      return -1;
    },
    timeComplexity: "O(log n)",
    spaceComplexity: "O(1)",
  }),
  defineProblem({
    id: "sorting-bubble",
    title: "Sort Values with Bubble Sort",
    difficulty: "Medium",
    topic: "Sorting · Arrays",
    statement: "Return a new array containing the numbers sorted in non-decreasing order using bubble sort.",
    constraints: ["0 <= values.length <= 2000"],
    functionName: "bubbleSort",
    signature: "bubbleSort(values)",
    starterCode: "function bubbleSort(values) {\n  // Implement bubble sort without mutating values.\n}",
    cases: [
      { input: [[5, 1, 4, 2]], expected: [1, 2, 4, 5] },
      { input: [[3, 3, -1]], expected: [-1, 3, 3] },
      { input: [[]], expected: [] },
    ],
    solve: (values) => {
      const result = [...values];
      for (let end = result.length - 1; end > 0; end -= 1) {
        let changed = false;
        for (let i = 0; i < end; i += 1) {
          if (result[i] > result[i + 1]) {
            [result[i], result[i + 1]] = [result[i + 1], result[i]];
            changed = true;
          }
        }
        if (!changed) break;
      }
      return result;
    },
    timeComplexity: "O(n²)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "stack-valid-brackets",
    title: "Validate Bracket Order",
    difficulty: "Medium",
    topic: "Stack · Strings",
    statement: "Return whether every bracket in text is correctly matched and nested. Other characters should be ignored.",
    constraints: ["0 <= text.length <= 10000"],
    functionName: "isValidBrackets",
    signature: "isValidBrackets(text)",
    starterCode: "function isValidBrackets(text) {\n  // Validate (), [], and {} using a stack.\n}",
    cases: [
      { input: ["({[]})"], expected: true },
      { input: ["([)]"], expected: false },
      { input: ["call(x[0])"], expected: true },
    ],
    solve: (text) => {
      const pairs = { ")": "(", "]": "[", "}": "{" };
      const stack = [];
      for (const character of text) {
        if ("([{".includes(character)) stack.push(character);
        else if (pairs[character] && stack.pop() !== pairs[character]) return false;
      }
      return stack.length === 0;
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "stack-remove-adjacent",
    title: "Remove Adjacent Duplicate Pairs",
    difficulty: "Medium",
    topic: "Stack · Strings",
    statement: "Repeatedly remove neighboring equal characters until no such pair remains, then return the result.",
    constraints: ["0 <= text.length <= 100000", "Input contains ASCII characters"],
    functionName: "removeAdjacentDuplicates",
    signature: "removeAdjacentDuplicates(text)",
    starterCode: "function removeAdjacentDuplicates(text) {\n  // Remove adjacent equal pairs with a stack.\n}",
    cases: [
      { input: ["abbaca"], expected: "ca" },
      { input: ["azxxzy"], expected: "ay" },
      { input: ["abc"], expected: "abc" },
    ],
    solve: (text) => {
      const stack = [];
      for (const character of text) {
        if (stack.at(-1) === character) stack.pop();
        else stack.push(character);
      }
      return stack.join("");
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "queue-operations",
    title: "Process Queue Operations",
    difficulty: "Medium",
    topic: "Queue · Basic problem-solving",
    statement: "Process enqueue and dequeue operations in order. Return the values removed by dequeue; an empty dequeue returns null.",
    constraints: ["0 <= operations.length <= 10000", "Each operation is enqueue or dequeue"],
    functionName: "processQueue",
    signature: "processQueue(operations)",
    starterCode: "function processQueue(operations) {\n  // Return dequeue results in order.\n}",
    cases: [
      { input: [[{ type: "enqueue", value: 4 }, { type: "enqueue", value: 7 }, { type: "dequeue" }]], expected: [4] },
      { input: [[{ type: "dequeue" }, { type: "enqueue", value: 2 }, { type: "dequeue" }]], expected: [null, 2] },
      { input: [[]], expected: [] },
    ],
    solve: (operations) => {
      const queue = [];
      const removed = [];
      let head = 0;
      for (const operation of operations) {
        if (operation.type === "enqueue") queue.push(operation.value);
        else if (operation.type === "dequeue") removed.push(head < queue.length ? queue[head++] : null);
      }
      return removed;
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "array-rotate-right",
    title: "Rotate an Array Right",
    difficulty: "Medium",
    topic: "Arrays · Two pointers",
    statement: "Return a new array rotated right by k positions. Negative k values rotate left.",
    constraints: ["0 <= nums.length <= 100000", "k is an integer"],
    functionName: "rotateRight",
    signature: "rotateRight(nums, k)",
    starterCode: "function rotateRight(nums, k) {\n  // Return a rotated copy.\n}",
    cases: [
      { input: [[1, 2, 3, 4, 5], 2], expected: [4, 5, 1, 2, 3] },
      { input: [[1, 2, 3], -1], expected: [2, 3, 1] },
      { input: [[], 4], expected: [] },
      { input: [[1, 2, 3], 3], expected: [1, 2, 3] },
    ],
    solve: (nums, k) => {
      if (!nums.length) return [];
      const shift = ((k % nums.length) + nums.length) % nums.length;
      if (shift === 0) return [...nums];
      return nums.slice(-shift).concat(nums.slice(0, -shift));
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "string-group-anagrams",
    title: "Group Anagram Words",
    difficulty: "Medium",
    topic: "Strings · Hash maps · Sorting",
    statement: "Group words that contain the same letters. Sort words within each group and sort groups by their first word.",
    constraints: ["Words contain lowercase English letters", "0 <= words.length <= 10000"],
    functionName: "groupAnagrams",
    signature: "groupAnagrams(words)",
    starterCode: "function groupAnagrams(words) {\n  // Return sorted anagram groups.\n}",
    cases: [
      { input: [["eat", "tea", "tan", "ate", "nat", "bat"]], expected: [["ate", "eat", "tea"], ["bat"], ["nat", "tan"]] },
      { input: [[""]], expected: [[""]] },
      { input: [[]], expected: [] },
    ],
    solve: (words) => {
      const groups = new Map();
      for (const word of words) {
        const key = [...word].sort().join("");
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(word);
      }
      return [...groups.values()]
        .map((group) => group.sort())
        .sort((left, right) => left[0].localeCompare(right[0]));
    },
    timeComplexity: "O(n · m log m)",
    spaceComplexity: "O(n · m)",
  }),
  defineProblem({
    id: "string-longest-unique-substring",
    title: "Longest Substring Without Repeats",
    difficulty: "Medium",
    topic: "Strings · Hash maps · Two pointers",
    statement: "Return the length of the longest substring with no repeated characters.",
    constraints: ["0 <= text.length <= 100000"],
    functionName: "lengthOfLongestSubstring",
    signature: "lengthOfLongestSubstring(text)",
    starterCode: "function lengthOfLongestSubstring(text) {\n  // Use a sliding window.\n}",
    cases: [
      { input: ["abcabcbb"], expected: 3 },
      { input: ["bbbbb"], expected: 1 },
      { input: [""], expected: 0 },
    ],
    solve: (text) => {
      const lastSeen = new Map();
      let left = 0;
      let longest = 0;
      for (let right = 0; right < text.length; right += 1) {
        const character = text[right];
        if (lastSeen.has(character)) left = Math.max(left, lastSeen.get(character) + 1);
        lastSeen.set(character, right);
        longest = Math.max(longest, right - left + 1);
      }
      return longest;
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(k)",
  }),
  defineProblem({
    id: "array-count-subarrays-sum",
    title: "Count Subarrays with a Target Sum",
    difficulty: "Medium",
    topic: "Arrays · Hash maps · Prefix sums",
    statement: "Count contiguous subarrays whose values sum to target. Values may be negative.",
    constraints: ["0 <= nums.length <= 100000", "Values and target are integers"],
    functionName: "countSubarrays",
    signature: "countSubarrays(nums, target)",
    starterCode: "function countSubarrays(nums, target) {\n  // Count matching contiguous ranges.\n}",
    cases: [
      { input: [[1, 1, 1], 2], expected: 2 },
      { input: [[1, -1, 0], 0], expected: 3 },
      { input: [[], 0], expected: 0 },
    ],
    solve: (nums, target) => {
      const counts = new Map([[0, 1]]);
      let prefix = 0;
      let total = 0;
      for (const value of nums) {
        prefix += value;
        total += counts.get(prefix - target) || 0;
        counts.set(prefix, (counts.get(prefix) || 0) + 1);
      }
      return total;
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "array-merge-intervals",
    title: "Merge Overlapping Intervals",
    difficulty: "Medium",
    topic: "Sorting · Arrays",
    statement: "Merge every pair of overlapping intervals and return the merged intervals sorted by start.",
    constraints: ["Each interval is [start, end] with start <= end", "0 <= intervals.length <= 10000"],
    functionName: "mergeIntervals",
    signature: "mergeIntervals(intervals)",
    starterCode: "function mergeIntervals(intervals) {\n  // Return non-overlapping intervals.\n}",
    cases: [
      { input: [[[1, 3], [2, 6], [8, 10], [15, 18]]], expected: [[1, 6], [8, 10], [15, 18]] },
      { input: [[[1, 4], [4, 5]]], expected: [[1, 5]] },
      { input: [[]], expected: [] },
    ],
    solve: (intervals) => {
      const sorted = intervals.map((item) => [...item]).sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const interval of sorted) {
        const last = merged.at(-1);
        if (!last || interval[0] > last[1]) merged.push(interval);
        else last[1] = Math.max(last[1], interval[1]);
      }
      return merged;
    },
    timeComplexity: "O(n log n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "array-three-sum",
    title: "Find Unique Triplets that Sum to Zero",
    difficulty: "Medium",
    topic: "Arrays · Sorting · Two pointers",
    statement: "Return all unique triplets whose values sum to zero. Sort each triplet and the final list lexicographically.",
    constraints: ["0 <= nums.length <= 3000"],
    functionName: "threeSum",
    signature: "threeSum(nums)",
    starterCode: "function threeSum(nums) {\n  // Return unique triplets that sum to zero.\n}",
    cases: [
      { input: [[-1, 0, 1, 2, -1, -4]], expected: [[-1, -1, 2], [-1, 0, 1]] },
      { input: [[0, 0, 0]], expected: [[0, 0, 0]] },
      { input: [[1, 2]], expected: [] },
    ],
    solve: (nums) => {
      const sorted = [...nums].sort((a, b) => a - b);
      const result = [];
      for (let i = 0; i < sorted.length - 2; i += 1) {
        if (i && sorted[i] === sorted[i - 1]) continue;
        let left = i + 1;
        let right = sorted.length - 1;
        while (left < right) {
          const sum = sorted[i] + sorted[left] + sorted[right];
          if (sum === 0) {
            result.push([sorted[i], sorted[left], sorted[right]]);
            left += 1;
            right -= 1;
            while (left < right && sorted[left] === sorted[left - 1]) left += 1;
            while (left < right && sorted[right] === sorted[right + 1]) right -= 1;
          } else if (sum < 0) left += 1;
          else right -= 1;
        }
      }
      return result;
    },
    timeComplexity: "O(n²)",
    spaceComplexity: "O(n) including sorting",
  }),
  defineProblem({
    id: "array-flatten-recursively",
    title: "Flatten Nested Arrays",
    difficulty: "Medium",
    topic: "Recursion · Arrays",
    statement: "Recursively flatten nested arrays into a single array while preserving value order.",
    constraints: ["Nesting depth is at most 100", "Input contains JSON-compatible primitive values and arrays"],
    functionName: "flattenArray",
    signature: "flattenArray(values)",
    starterCode: "function flattenArray(values) {\n  // Flatten nested arrays recursively.\n}",
    cases: [
      { input: [[1, [2, [3]], 4]], expected: [1, 2, 3, 4] },
      { input: [[[], [1, []]]], expected: [1] },
      { input: [[]], expected: [] },
    ],
    solve: (values) => values.reduce(
      (flat, value) => flat.concat(Array.isArray(value) ? flattenArrayReference(value) : [value]),
      []
    ),
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "stack-evaluate-rpn",
    title: "Evaluate Reverse Polish Notation",
    difficulty: "Medium",
    topic: "Stack · Basic problem-solving",
    statement: "Evaluate a valid reverse Polish expression containing integer tokens and +, -, *, /. Division truncates toward zero.",
    constraints: ["1 <= tokens.length <= 10000", "Every intermediate result fits a safe integer"],
    functionName: "evaluateRPN",
    signature: "evaluateRPN(tokens)",
    starterCode: "function evaluateRPN(tokens) {\n  // Evaluate tokens using a stack.\n}",
    cases: [
      { input: [["2", "1", "+", "3", "*"]], expected: 9 },
      { input: [["4", "13", "5", "/", "+"]], expected: 6 },
      { input: [["7", "-3", "/"]], expected: -2 },
    ],
    solve: (tokens) => {
      const stack = [];
      for (const token of tokens) {
        if (!["+", "-", "*", "/"].includes(token)) stack.push(Number(token));
        else {
          const right = stack.pop();
          const left = stack.pop();
          if (token === "+") stack.push(left + right);
          if (token === "-") stack.push(left - right);
          if (token === "*") stack.push(left * right);
          if (token === "/") stack.push(Math.trunc(left / right));
        }
      }
      return stack.pop();
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "sorting-quick-sort",
    title: "Implement Quick Sort",
    difficulty: "Medium",
    topic: "Sorting · Recursion",
    statement: "Return a sorted copy of the input numbers using quick sort.",
    constraints: ["0 <= values.length <= 5000"],
    functionName: "quickSort",
    signature: "quickSort(values)",
    starterCode: "function quickSort(values) {\n  // Return a sorted copy using quick sort.\n}",
    cases: [
      { input: [[9, 3, 7, 1, 8, 2]], expected: [1, 2, 3, 7, 8, 9] },
      { input: [[4, 4, -1]], expected: [-1, 4, 4] },
      { input: [[]], expected: [] },
    ],
    solve: (values) => {
      if (values.length < 2) return [...values];
      const pivot = values[Math.floor(values.length / 2)];
      const lower = [];
      const equal = [];
      const upper = [];
      for (const value of values) {
        if (value < pivot) lower.push(value);
        else if (value > pivot) upper.push(value);
        else equal.push(value);
      }
      return quickSortReference(lower).concat(equal, quickSortReference(upper));
    },
    timeComplexity: "O(n log n) average",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "array-longest-consecutive",
    title: "Longest Consecutive Sequence",
    difficulty: "Hard",
    topic: "Arrays · Hash sets",
    statement: "Return the length of the longest run of consecutive integer values, regardless of input order.",
    constraints: ["0 <= nums.length <= 100000"],
    functionName: "longestConsecutive",
    signature: "longestConsecutive(nums)",
    starterCode: "function longestConsecutive(nums) {\n  // Aim for linear time with a set.\n}",
    cases: [
      { input: [[100, 4, 200, 1, 3, 2]], expected: 4 },
      { input: [[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]], expected: 9 },
      { input: [[]], expected: 0 },
    ],
    solve: (nums) => {
      const values = new Set(nums);
      let longest = 0;
      for (const value of values) {
        if (!values.has(value - 1)) {
          let current = value;
          while (values.has(current)) current += 1;
          longest = Math.max(longest, current - value);
        }
      }
      return longest;
    },
    timeComplexity: "O(n) average",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "array-trap-rainwater",
    title: "Collect Rain Water",
    difficulty: "Hard",
    topic: "Arrays · Two pointers",
    statement: "Given non-negative bar heights, return the total units of rain water trapped after rainfall.",
    constraints: ["0 <= heights.length <= 20000", "0 <= heights[i] <= 100000"],
    functionName: "trapRainwater",
    signature: "trapRainwater(heights)",
    starterCode: "function trapRainwater(heights) {\n  // Use two pointers and running maxima.\n}",
    cases: [
      { input: [[0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]], expected: 6 },
      { input: [[4, 2, 0, 3, 2, 5]], expected: 9 },
      { input: [[1, 2, 3]], expected: 0 },
    ],
    solve: (heights) => {
      let left = 0;
      let right = heights.length - 1;
      let leftMax = 0;
      let rightMax = 0;
      let water = 0;
      while (left < right) {
        if (heights[left] <= heights[right]) {
          leftMax = Math.max(leftMax, heights[left]);
          water += leftMax - heights[left++];
        } else {
          rightMax = Math.max(rightMax, heights[right]);
          water += rightMax - heights[right--];
        }
      }
      return water;
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(1)",
  }),
  defineProblem({
    id: "string-minimum-window",
    title: "Minimum Covering Window",
    difficulty: "Hard",
    topic: "Strings · Hash maps · Two pointers",
    statement: "Return the shortest substring of source that contains every character in target with its required multiplicity. Return an empty string if none exists.",
    constraints: ["0 <= source.length, target.length <= 10000", "Inputs contain ASCII characters"],
    functionName: "minWindowSubstring",
    signature: "minWindowSubstring(source, target)",
    starterCode: "function minWindowSubstring(source, target) {\n  // Find the shortest covering window.\n}",
    cases: [
      { input: ["ADOBECODEBANC", "ABC"], expected: "BANC" },
      { input: ["a", "a"], expected: "a" },
      { input: ["a", "aa"], expected: "" },
    ],
    solve: (source, target) => {
      if (!target || target.length > source.length) return "";
      const needed = new Map();
      for (const character of target) needed.set(character, (needed.get(character) || 0) + 1);
      let missing = target.length;
      let left = 0;
      let bestStart = 0;
      let bestLength = Infinity;
      for (let right = 0; right < source.length; right += 1) {
        const character = source[right];
        if (needed.has(character)) {
          if (needed.get(character) > 0) missing -= 1;
          needed.set(character, needed.get(character) - 1);
        }
        while (missing === 0) {
          if (right - left + 1 < bestLength) {
            bestStart = left;
            bestLength = right - left + 1;
          }
          const removed = source[left++];
          if (needed.has(removed)) {
            needed.set(removed, needed.get(removed) + 1);
            if (needed.get(removed) > 0) missing += 1;
          }
        }
      }
      return bestLength === Infinity ? "" : source.slice(bestStart, bestStart + bestLength);
    },
    timeComplexity: "O(n + m)",
    spaceComplexity: "O(k)",
  }),
  defineProblem({
    id: "stack-largest-rectangle",
    title: "Largest Rectangle in a Histogram",
    difficulty: "Hard",
    topic: "Stack · Arrays",
    statement: "Return the largest rectangle area that can be formed from adjacent histogram bars.",
    constraints: ["0 <= heights.length <= 100000", "0 <= heights[i] <= 100000"],
    functionName: "largestRectangle",
    signature: "largestRectangle(heights)",
    starterCode: "function largestRectangle(heights) {\n  // Use an increasing stack of indices.\n}",
    cases: [
      { input: [[2, 1, 5, 6, 2, 3]], expected: 10 },
      { input: [[2, 4]], expected: 4 },
      { input: [[]], expected: 0 },
    ],
    solve: (heights) => {
      const stack = [];
      let maximum = 0;
      for (let i = 0; i <= heights.length; i += 1) {
        const current = i === heights.length ? 0 : heights[i];
        while (stack.length && heights[stack.at(-1)] > current) {
          const height = heights[stack.pop()];
          const width = stack.length ? i - stack.at(-1) - 1 : i;
          maximum = Math.max(maximum, height * width);
        }
        stack.push(i);
      }
      return maximum;
    },
    timeComplexity: "O(n)",
    spaceComplexity: "O(n)",
  }),
  defineProblem({
    id: "array-median-two-sorted",
    title: "Median of Two Sorted Arrays",
    difficulty: "Hard",
    topic: "Arrays · Searching · Binary search",
    statement: "Return the median of two sorted arrays in O(log(min(n, m))) time. At least one array is non-empty.",
    constraints: ["Inputs are sorted in non-decreasing order", "1 <= combined length <= 200000"],
    functionName: "findMedianSortedArrays",
    signature: "findMedianSortedArrays(left, right)",
    starterCode: "function findMedianSortedArrays(left, right) {\n  // Partition the shorter array with binary search.\n}",
    cases: [
      { input: [[1, 3], [2]], expected: 2 },
      { input: [[1, 2], [3, 4]], expected: 2.5 },
      { input: [[], [5]], expected: 5 },
    ],
    solve: (leftInput, rightInput) => {
      let left = leftInput;
      let right = rightInput;
      if (left.length > right.length) [left, right] = [right, left];
      let low = 0;
      let high = left.length;
      while (low <= high) {
        const cutLeft = Math.floor((low + high) / 2);
        const cutRight = Math.floor((left.length + right.length + 1) / 2) - cutLeft;
        const leftMax = cutLeft === 0 ? -Infinity : left[cutLeft - 1];
        const rightMin = cutLeft === left.length ? Infinity : left[cutLeft];
        const otherLeftMax = cutRight === 0 ? -Infinity : right[cutRight - 1];
        const otherRightMin = cutRight === right.length ? Infinity : right[cutRight];
        if (leftMax <= otherRightMin && otherLeftMax <= rightMin) {
          const lower = Math.max(leftMax, otherLeftMax);
          if ((left.length + right.length) % 2) return lower;
          return (lower + Math.min(rightMin, otherRightMin)) / 2;
        }
        if (leftMax > otherRightMin) high = cutLeft - 1;
        else low = cutLeft + 1;
      }
      return null;
    },
    timeComplexity: "O(log(min(n, m)))",
    spaceComplexity: "O(1)",
  }),
  defineProblem({
    id: "array-merge-k-sorted",
    title: "Merge Multiple Sorted Arrays",
    difficulty: "Hard",
    topic: "Arrays · Sorting · Basic problem-solving",
    statement: "Merge k sorted arrays into one sorted array.",
    constraints: ["Each inner array is sorted", "Total number of values is at most 100000"],
    functionName: "mergeKSortedArrays",
    signature: "mergeKSortedArrays(arrays)",
    starterCode: "function mergeKSortedArrays(arrays) {\n  // Return every value in sorted order.\n}",
    cases: [
      { input: [[[1, 4, 7], [2, 5], [3, 6]]], expected: [1, 2, 3, 4, 5, 6, 7] },
      { input: [[[], [-1, 2]]], expected: [-1, 2] },
      { input: [[]], expected: [] },
    ],
    solve: (arrays) => arrays.flat().sort((a, b) => a - b),
    timeComplexity: "O(N log N)",
    spaceComplexity: "O(N)",
  }),
];

function flattenArrayReference(values) {
  return values.reduce(
    (flat, value) => flat.concat(Array.isArray(value) ? flattenArrayReference(value) : [value]),
    []
  );
}

function quickSortReference(values) {
  if (values.length < 2) return values;
  const pivot = values[Math.floor(values.length / 2)];
  const lower = [];
  const equal = [];
  const upper = [];
  for (const value of values) {
    if (value < pivot) lower.push(value);
    else if (value > pivot) upper.push(value);
    else equal.push(value);
  }
  return quickSortReference(lower).concat(equal, quickSortReference(upper));
}

const difficultyRank = { Easy: 0, Medium: 1, Hard: 2 };
const sortedProblems = [...problems].sort((left, right) =>
  left.difficulty.localeCompare(right.difficulty) || left.id.localeCompare(right.id)
);

const getCodingProblemById = (id) => problems.find((problem) => problem.id === id) || null;

const getPublicCodingProblem = (id) => {
  const problem = getCodingProblemById(id);
  if (!problem) return null;
  const { referenceSolution, ...publicProblem } = problem;
  void referenceSolution;
  return publicProblem;
};

const getCodingProblemForOrder = (difficulty, order, previousIds = []) => {
  if (!Number.isInteger(order) || order < 1) return null;
  const rank = difficultyRank[difficulty] ?? difficultyRank.Medium;
  const used = new Set(previousIds);
  const candidates = [...sortedProblems].sort((left, right) =>
    Math.abs(difficultyRank[left.difficulty] - rank) -
      Math.abs(difficultyRank[right.difficulty] - rank) ||
    left.difficulty.localeCompare(right.difficulty) ||
    left.id.localeCompare(right.id)
  );
  const unused = candidates.filter((problem) => !used.has(problem.id));
  return unused[0] || null;
};

const validateCodingQuestionBank = () => {
  const ids = new Set();
  for (const problem of problems) {
    if (
      !problem.id ||
      ids.has(problem.id) ||
      !problem.statement ||
      !problem.constraints.length ||
      !problem.functionName ||
      !problem.signature ||
      !problem.starterCode ||
      !problem.practiceTests.length ||
      typeof problem.referenceSolution !== "function"
    ) {
      return false;
    }
    ids.add(problem.id);
    for (const testCase of problem.practiceTests) {
      const actual = problem.referenceSolution(...structuredClone(testCase.input));
      if (JSON.stringify(actual) !== JSON.stringify(testCase.expected)) return false;
    }
  }
  return true;
};

module.exports = {
  CODING_PROBLEMS: problems,
  getCodingProblemById,
  getPublicCodingProblem,
  getCodingProblemForOrder,
  validateCodingQuestionBank,
};
