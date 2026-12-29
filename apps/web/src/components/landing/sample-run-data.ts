import { STEPS, type StepLine } from '@dakiya/engine/types';

/**
 * A scripted run on a made-up company, played on the landing page.
 * Every name and address here is fake.
 */
export const SAMPLE_RUN: Array<{ seconds: number; summary: string; lines: StepLine[] }> = [
  {
    seconds: 0.7,
    summary: 'request accepted',
    lines: [
      { key: 'company', value: 'acme.example' },
      { key: 'team', value: 'engineering' },
      { key: 'seniority', value: 'leaders first' },
      { key: 'region', value: 'anywhere' },
    ],
  },
  {
    seconds: 1.2,
    summary: '31 pages queued',
    lines: [
      { key: 'website', value: 'acme.example', tag: 'found', tone: 'ok' },
      { key: 'mail', value: 'acme.example', tag: 'accepts mail', tone: 'ok' },
      { key: 'look in', value: 'team, blog, press' },
      { key: '', value: 'talks, papers, docs' },
    ],
  },
  {
    seconds: 2.2,
    summary: '31 read, 0 blocked',
    lines: [
      { value: '/about/team', tag: 'names' },
      { value: '/press/series-b', tag: 'email', tone: 'hit' },
      { value: '/talks/devconf.pdf', tag: 'email', tone: 'hit' },
      { value: '/papers/consensus.pdf', tag: 'email', tone: 'hit' },
      { value: '+ 27 more pages', tone: 'dim' },
    ],
  },
  {
    seconds: 1.4,
    summary: '8 personal, 2 shared',
    lines: [
      { value: 'ava.example@acme.example', tag: 'press', tone: 'mark' },
      { value: 'mira.demo@acme.example', tag: 'slides', tone: 'mark' },
      { value: 'ivy.lorem@acme.example', tag: 'paper', tone: 'mark' },
      { value: 'jdoe@acme.example', tag: '6 yrs old', tone: 'warn' },
      { value: 'press@acme.example', tag: 'shared', tone: 'strike' },
    ],
  },
  {
    seconds: 1.2,
    summary: 'confidence high',
    lines: [
      { value: 'first.last', tag: '7 of 8', bar: 87.5 },
      { value: 'flast', tag: '1 of 8', bar: 12.5, tone: 'dim' },
      { key: 'habit', value: 'first.last@acme.example', tone: 'mark' },
    ],
  },
  {
    seconds: 1.6,
    summary: '24 candidates',
    lines: [
      { initials: 'AE', value: 'Ava Example', tag: 'VP Eng' },
      { initials: 'RS', value: 'Rohan Sample', tag: 'EM' },
      { initials: 'MD', value: 'Mira Demo', tag: 'Director' },
      { initials: 'LP', value: 'Leo Placeholder', tag: 'EM' },
      { value: '+ 20 more people', tone: 'dim' },
    ],
  },
  {
    seconds: 1.8,
    summary: '14 stay, 10 moved on',
    lines: [
      { initials: 'AE', value: 'Ava Example', tag: 'still there', tone: 'ok' },
      { initials: 'IL', value: 'Ivy Lorem', tag: 'moved on', tone: 'strike' },
      { initials: 'RS', value: 'Rohan Sample', tag: 'still there', tone: 'ok' },
      { initials: 'MI', value: 'Max Ipsum', tag: 'moved on', tone: 'strike' },
      { initials: 'MD', value: 'Mira Demo', tag: 'still there', tone: 'ok' },
    ],
  },
  {
    seconds: 1.4,
    summary: 'top 10 of 14',
    lines: [
      { key: '01', value: 'Ava Example', tag: '98', bar: 98 },
      { key: '02', value: 'Rohan Sample', tag: '95', bar: 95 },
      { key: '03', value: 'Mira Demo', tag: '93', bar: 93 },
      { key: '04', value: 'Leo Placeholder', tag: '90', bar: 90 },
      { key: '05', value: 'Nia Mockford', tag: '87', bar: 87 },
    ],
  },
  {
    seconds: 1.0,
    summary: '10 ready',
    lines: [
      { key: '01', value: 'ava.example@acme.example', confidence: 4 },
      { key: '02', value: 'rohan.sample@acme.example', confidence: 3 },
      { key: '03', value: 'mira.demo@acme.example', confidence: 4 },
      { key: '04', value: 'leo.placeholder@acme.example', confidence: 3 },
      { key: '05', value: 'nia.mockford@acme.example', confidence: 3 },
    ],
  },
];

if (SAMPLE_RUN.length !== STEPS.length) throw new Error('Sample run must cover every step.');

export const SAMPLE_TOTAL = SAMPLE_RUN.reduce((a, s) => a + s.seconds, 0);
