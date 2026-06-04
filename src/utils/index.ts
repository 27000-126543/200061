import { v4 as uuidv4 } from 'uuid';
import { Position, ResourceType } from '../types';

export const generateId = (): string => {
  return uuidv4();
};

export const calculateDistance = (pos1: Position, pos2: Position): number => {
  return Math.sqrt(Math.pow(pos2.x - pos1.x, 2) + Math.pow(pos2.y - pos1.y, 2));
};

export const randomInt = (min: number, max: number): number => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

export const randomFloat = (min: number, max: number): number => {
  return Math.random() * (max - min) + min;
};

export const clamp = (value: number, min: number, max: number): number => {
  return Math.min(Math.max(value, min), max);
};

export const formatNumber = (num: number, decimals: number = 2): string => {
  return num.toFixed(decimals);
};

export const formatDate = (date: Date): string => {
  return date.toLocaleString('zh-CN');
};

export const deepClone = <T>(obj: T): T => {
  return JSON.parse(JSON.stringify(obj));
};

export const calculateResourceKey = (type: ResourceType): string => {
  const names: Record<ResourceType, string> = {
    energy: '能源',
    metal: '金属',
    crystal: '晶体'
  };
  return names[type];
};

export const sleep = (ms: number): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

export const calculateEfficiencyBonus = (techLevel: number, baseBonus: number): number => {
  return 1 + techLevel * baseBonus;
};
