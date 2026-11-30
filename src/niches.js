'use strict';

const NICHES = [
  ['fashion', 'Fashion'],
  ['beauty', 'Beauty & skincare'],
  ['food', 'Food'],
  ['travel', 'Travel'],
  ['fitness', 'Fitness & health'],
  ['tech', 'Tech & gadgets'],
  ['gaming', 'Gaming'],
  ['finance', 'Finance'],
  ['education', 'Education'],
  ['comedy', 'Comedy & entertainment'],
  ['music', 'Music & dance'],
  ['parenting', 'Parenting & family'],
  ['lifestyle', 'Lifestyle'],
  ['sports', 'Sports'],
  ['art', 'Art & design'],
  ['other', 'Other'],
];

const NICHE_LABELS = new Map(NICHES);

module.exports = { NICHES, NICHE_LABELS };
