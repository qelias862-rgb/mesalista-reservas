import { fireEvent, render } from '@testing-library/react';
import useHotkeys from './useHotkeys';

function Demo({ onN, enabled = true }) {
  useHotkeys({ n: onN }, enabled);
  return <input aria-label="campo" />;
}

describe('useHotkeys', () => {
  it('ejecuta el atajo con la tecla correspondiente', () => {
    const onN = jest.fn();
    render(<Demo onN={onN} />);
    fireEvent.keyDown(window, { key: 'N' });
    expect(onN).toHaveBeenCalledTimes(1);
  });

  it('se ignora al escribir en un campo o con Ctrl', () => {
    const onN = jest.fn();
    const { getByLabelText } = render(<Demo onN={onN} />);
    fireEvent.keyDown(getByLabelText('campo'), { key: 'n' });
    fireEvent.keyDown(window, { key: 'n', ctrlKey: true });
    expect(onN).not.toHaveBeenCalled();
  });

  it('no escucha si está desactivado y limpia al desmontar', () => {
    const onN = jest.fn();
    const { rerender, unmount } = render(<Demo onN={onN} enabled={false} />);
    fireEvent.keyDown(window, { key: 'n' });
    expect(onN).not.toHaveBeenCalled();
    rerender(<Demo onN={onN} enabled />);
    unmount();
    fireEvent.keyDown(window, { key: 'n' });
    expect(onN).not.toHaveBeenCalled();
  });
});
