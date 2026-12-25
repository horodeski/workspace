import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfirmDialog } from '../ConfirmDialog';

function setup(onConfirm: () => Promise<void> | void) {
  const onOpenChange = jest.fn();
  render(
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title="Excluir?"
      description="Não dá para desfazer."
      confirmLabel="Excluir"
      onConfirm={onConfirm}
    />,
  );
  return { onOpenChange };
}

describe('ConfirmDialog', () => {
  it('runs onConfirm, then closes', async () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);
    const { onOpenChange } = setup(onConfirm);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('shows a busy state and blocks cancelling while the action is pending', async () => {
    let finish!: () => void;
    const { onOpenChange } = setup(() => new Promise<void>((resolve) => (finish = resolve)));

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Excluir' })).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(onOpenChange).not.toHaveBeenCalled();

    finish();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('stays open when the action fails so the user can retry', async () => {
    const onConfirm = jest.fn().mockRejectedValue(new Error('nope'));
    const { onOpenChange } = setup(onConfirm);

    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Excluir' })).toBeEnabled());
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
