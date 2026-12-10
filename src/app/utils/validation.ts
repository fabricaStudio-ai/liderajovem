export function normalizeWhatsAppDigits(raw: string): string {
  let digits = (raw || '').replace(/\D/g, '');
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  return digits;
}

export function validateWhatsApp(
  raw: string,
  required = true
): { valid: boolean; digits: string; error?: string } {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    if (!required) {
      return { valid: true, digits: '' };
    }
    return {
      valid: false,
      digits: '',
      error: 'Informe o WhatsApp somente com números e DDD (ex.: 11999998888).'
    };
  }

  if (/[a-zA-Z]/.test(trimmed)) {
    return {
      valid: false,
      digits: '',
      error: 'O WhatsApp deve conter somente números com DDD (ex.: 11999998888).'
    };
  }

  const digits = normalizeWhatsAppDigits(trimmed);
  if (digits.length < 10 || digits.length > 11) {
    return {
      valid: false,
      digits,
      error: 'WhatsApp inválido. Informe DDD + número (10 ou 11 dígitos, ex.: 11999998888).'
    };
  }

  const ddd = Number(digits.slice(0, 2));
  if (Number.isNaN(ddd) || ddd < 11 || ddd > 99) {
    return {
      valid: false,
      digits,
      error: 'DDD inválido. Informe um número com DDD válido (10 ou 11 dígitos).'
    };
  }

  return { valid: true, digits };
}

export function translateSupabaseError(
  err: unknown,
  fallback = 'Não foi possível concluir a operação. Tente novamente.'
): string {
  if (!err) return fallback;

  const obj = typeof err === 'object' ? (err as Record<string, unknown>) : null;
  const code = obj?.['code'] ? String(obj['code']) : '';
  const rawMessage =
    err instanceof Error
      ? err.message
      : obj?.['message']
        ? String(obj['message'])
        : typeof err === 'string'
          ? err
          : '';
  const msgLower = rawMessage.toLowerCase();

  if (
    code === '42501' ||
    msgLower.includes('permission denied') ||
    msgLower.includes('row-level security') ||
    msgLower.includes('insufficient privilege')
  ) {
    return `Permissão negada no Supabase (${rawMessage || 'RLS'}). Verifique seu papel na organização ou as políticas de acesso.`;
  }

  if (code === '23505' || msgLower.includes('duplicate key') || msgLower.includes('already exists')) {
    return 'Registro duplicado: já existe um item com essas informações.';
  }

  if (code === '23503' || msgLower.includes('foreign key')) {
    return 'Não foi possível concluir porque existem outros registros vinculados a este item.';
  }

  if (code === '23502' || msgLower.includes('null value in column')) {
    const colMatch = rawMessage.match(/column "([^"]+)"/);
    return colMatch?.[1]
      ? `Preencha o campo obrigatório "${colMatch[1]}" antes de salvar.`
      : 'Preencha todos os campos obrigatórios antes de salvar.';
  }

  if (code === '23514' || msgLower.includes('violates check constraint')) {
    const constraintMatch = rawMessage.match(/constraint "([^"]+)"/);
    return constraintMatch?.[1]
      ? `Valor inválido para a regra "${constraintMatch[1]}". Confira os dados informados.`
      : 'Valor inválido para um dos campos selecionados. Confira tipo e status.';
  }

  if (code === '22P02' || msgLower.includes('invalid input syntax')) {
    return 'Formato de dado inválido. Confira datas, números ou identificadores preenchidos.';
  }

  if (code === 'PGRST116') {
    return 'Registro não encontrado no banco de dados.';
  }

  if (code === 'PGRST204' || code === '42703' || msgLower.includes('could not find the') || msgLower.includes('does not exist')) {
    return `Campo ou tabela não encontrado no Supabase: ${rawMessage}`;
  }

  if (
    msgLower.includes('failed to fetch') ||
    msgLower.includes('networkerror') ||
    msgLower.includes('fetch failed') ||
    msgLower.includes('network request failed')
  ) {
    return 'Sem conexão com o Supabase. Verifique sua internet e tente novamente.';
  }

  if (msgLower.includes('jwt') || msgLower.includes('not authenticated') || msgLower.includes('session')) {
    return 'Sua sessão expirou. Entre novamente para continuar.';
  }

  return rawMessage ? `${fallback} (${rawMessage})` : fallback;
}
