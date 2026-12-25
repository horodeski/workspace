import { ApiError } from '../api';
import { getErrorMessage } from '../errors';

jest.mock('../env', () => ({ API_URL: '' }));

describe('getErrorMessage', () => {
  it('uses the API message', () => {
    expect(getErrorMessage(new ApiError(409, 'Já existe'))).toBe('Já existe');
  });

  it('joins validation details for 400 responses', () => {
    const error = new ApiError(400, 'Validation failed', {
      details: [{ message: 'Título obrigatório' }, { message: 'Data inválida' }],
    });
    expect(getErrorMessage(error)).toBe('Título obrigatório. Data inválida');
  });

  it('explains network failures', () => {
    expect(getErrorMessage(new TypeError('Failed to fetch'))).toBe('Não foi possível conectar ao servidor.');
  });

  it('falls back for unknown errors', () => {
    expect(getErrorMessage('boom', 'Falhou')).toBe('Falhou');
  });
});
