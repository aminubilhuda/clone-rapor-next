import { describe, expect, it } from 'vitest';
import { isUserEditingElement } from '../../components/ui/auto-refresh';

describe('isUserEditingElement', () => {
  it('returns true when an interactive form element is focused', () => {
    expect(isUserEditingElement('INPUT', false, false)).toBe(true);
    expect(isUserEditingElement('textarea', false, false)).toBe(true);
    expect(isUserEditingElement('SELECT', false, false)).toBe(true);
  });

  it('returns true when element is contentEditable or a dialog is open', () => {
    expect(isUserEditingElement('DIV', true, false)).toBe(true);
    expect(isUserEditingElement('BODY', false, true)).toBe(true);
  });

  it('returns false when user is just reading the page', () => {
    expect(isUserEditingElement('BODY', false, false)).toBe(false);
    expect(isUserEditingElement('DIV', false, false)).toBe(false);
    expect(isUserEditingElement(null, false, false)).toBe(false);
  });
});
