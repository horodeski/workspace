import { render, screen, waitFor } from '@testing-library/react';
import { RichTextEditor } from '../RichTextEditor';
import { RichTextContent } from '../RichTextContent';

describe('RichTextEditor', () => {
  it('renders one toolbar button per requested feature', async () => {
    render(<RichTextEditor value="" onChange={jest.fn()} features={['bold', 'bulletList']} />);

    expect(await screen.findByRole('button', { name: 'Negrito' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lista' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Itálico' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Link' })).not.toBeInTheDocument();
  });

  it('offers a link button only when asked', async () => {
    render(<RichTextEditor value="" onChange={jest.fn()} features={['bold', 'link']} />);
    expect(await screen.findByRole('button', { name: 'Link' })).toBeInTheDocument();
  });

  it('follows external value changes without echoing them back through onChange', async () => {
    const onChange = jest.fn();
    const { rerender } = render(<RichTextEditor value="<p>Primeiro</p>" onChange={onChange} />);
    expect(await screen.findByText('Primeiro')).toBeInTheDocument();

    rerender(<RichTextEditor value="<p>Segundo</p>" onChange={onChange} />);

    expect(await screen.findByText('Segundo')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is read-only and can hide its toolbar when disabled', async () => {
    render(
      <RichTextEditor id="notes" value="<p>Texto</p>" onChange={jest.fn()} disabled hideToolbarWhenDisabled />,
    );

    const editor = await screen.findByRole('textbox');
    await waitFor(() => expect(editor).toHaveAttribute('contenteditable', 'false'));
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
  });

  it('exposes the id and accessibility attributes on the editable element', async () => {
    render(
      <RichTextEditor id="notes" value="" onChange={jest.fn()} invalid aria-describedby="notes-hint" />,
    );

    const editor = await screen.findByRole('textbox');
    expect(editor).toHaveAttribute('id', 'notes');
    expect(editor).toHaveAttribute('aria-invalid', 'true');
    expect(editor).toHaveAttribute('aria-describedby', 'notes-hint');
  });
});

describe('RichTextContent', () => {
  it('renders plain text as a paragraph', () => {
    render(<RichTextContent content="apenas texto" />);
    expect(screen.getByText('apenas texto').tagName).toBe('P');
  });

  it('renders allowed HTML', () => {
    render(<RichTextContent content="<p>Olá <strong>mundo</strong></p>" />);
    expect(screen.getByText('mundo').tagName).toBe('STRONG');
  });

  it('strips scripts and event handlers before they reach the DOM', () => {
    const { container } = render(
      <RichTextContent content={'<p onclick="alert(1)">ok</p><img src=x onerror="alert(2)"><script>alert(3)</script>'} />,
    );

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.innerHTML).not.toMatch(/onclick|onerror/i);
    expect(screen.getByText('ok')).toBeInTheDocument();
  });

  it('opens links in a new tab without leaking the opener, and drops javascript: URLs', () => {
    const { container } = render(
      <RichTextContent content={'<a href="https://example.com">safe</a><a href="javascript:alert(1)">bad</a>'} />,
    );

    const [safe, bad] = Array.from(container.querySelectorAll('a'));
    expect(safe).toHaveAttribute('target', '_blank');
    expect(safe.getAttribute('rel')).toContain('noopener');
    expect(bad.getAttribute('href')).toBeNull();
  });
});
