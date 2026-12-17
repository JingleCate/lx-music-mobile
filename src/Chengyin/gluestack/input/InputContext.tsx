import type { InputContext } from './types';
import { createContext } from '../bridge';

export const [InputProvider, useInput] =
  createContext<InputContext>('InputContext');
