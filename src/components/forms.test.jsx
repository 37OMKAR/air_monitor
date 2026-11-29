// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Field, NumberField, SelectField } from './Field.jsx';
import { MemberForm } from './setup/MemberForm.jsx';
import { Setup } from './Setup.jsx';
import { currentLocation } from './setup/currentLocation.js';
import { DEMO_FAMILY } from '../demo.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('form fields', () => {
  it('Field is labelled and reports the typed text', async () => {
    const onChange = vi.fn();
    render(<Field label="Name" value="" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText('Name'), 'A');
    expect(onChange).toHaveBeenCalledWith('A');
  });
  it('NumberField reports numbers, not strings', async () => {
    const onChange = vi.fn();
    render(<NumberField label="Age" value={0} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText('Age'), '7');
    expect(onChange).toHaveBeenLastCalledWith(7);
  });
  it('SelectField is labelled and reports the choice', async () => {
    const onChange = vi.fn();
    render(
      <SelectField label="Activity" value="rest" onChange={onChange}>
        <option>rest</option>
        <option>heavy</option>
      </SelectField>,
    );
    await userEvent.selectOptions(screen.getByLabelText('Activity'), 'heavy');
    expect(onChange).toHaveBeenCalledWith('heavy');
  });
});

describe('MemberForm', () => {
  const member = DEMO_FAMILY[0];
  it('edits one field at a time and keeps the rest', async () => {
    const onChange = vi.fn();
    render(
      <MemberForm
        member={member}
        lang="en"
        canRemove={false}
        onChange={onChange}
        onRemove={vi.fn()}
      />,
    );
    await userEvent.selectOptions(screen.getByLabelText('Outdoor activity'), 'heavy');
    expect(onChange).toHaveBeenCalledWith({ ...member, activity: 'heavy' });
  });
  it('only offers removal when there is more than one person', async () => {
    const onRemove = vi.fn();
    const { rerender } = render(
      <MemberForm
        member={member}
        lang="en"
        canRemove={false}
        onChange={vi.fn()}
        onRemove={onRemove}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Remove person' })).toBeNull();
    rerender(
      <MemberForm member={member} lang="en" canRemove onChange={vi.fn()} onRemove={onRemove} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove person' }));
    expect(onRemove).toHaveBeenCalled();
  });
});

describe('currentLocation', () => {
  const stubGeolocation = (impl) =>
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition: impl },
      configurable: true,
    });

  it('resolves to rounded coordinates', async () => {
    stubGeolocation((ok) => ok({ coords: { latitude: 30.123456, longitude: 75.987654 } }));
    expect(await currentLocation()).toEqual({ lat: 30.123, lon: 75.988 });
  });
  it('rejects with the browser message when permission is denied', async () => {
    stubGeolocation((_ok, fail) => fail({ message: 'User denied Geolocation' }));
    await expect(currentLocation()).rejects.toThrow('User denied Geolocation');
  });
  it('rejects where geolocation does not exist', async () => {
    Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true });
    await expect(currentLocation()).rejects.toThrow(/not available/);
  });
});

describe('Setup', () => {
  const blank = [{ id: 'm0', name: '', age: 35, activity: 'light', startHour: 7, durationH: 1 }];
  const renderSetup = (props = {}) => {
    const handlers = { onDone: vi.fn(), onDemo: vi.fn() };
    render(<Setup init={{ family: blank, loc: null }} lang="en" {...handlers} {...props} />);
    return handlers;
  };

  it('cannot start until everyone has a name and the location is known', async () => {
    renderSetup();
    const start = screen.getByRole('button', { name: 'Start' });
    expect(start).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Name'), 'Asha');
    expect(start).toBeDisabled(); // still no location
  });

  it('finishes with the family and location', async () => {
    const { onDone } = renderSetup();
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition: (ok) => ok({ coords: { latitude: 30.9, longitude: 75.85 } }) },
      configurable: true,
    });
    await userEvent.type(screen.getByLabelText('Name'), 'Asha');
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(await screen.findByText('30.9, 75.85')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(onDone).toHaveBeenCalledWith([{ ...blank[0], name: 'Asha' }], { lat: 30.9, lon: 75.85 });
  });

  it('tells the person when location is refused', async () => {
    renderSetup();
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition: (_ok, fail) => fail({ message: 'User denied Geolocation' }) },
      configurable: true,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }));
    await vi.waitFor(() => expect(alert).toHaveBeenCalledWith('User denied Geolocation'));
  });

  it('adds and removes people, up to eight', async () => {
    renderSetup();
    const add = screen.getByRole('button', { name: '+ Add person' });
    await userEvent.click(add);
    expect(screen.getAllByLabelText('Name')).toHaveLength(2);
    await userEvent.click(screen.getAllByRole('button', { name: 'Remove person' })[1]);
    expect(screen.getAllByLabelText('Name')).toHaveLength(1);
    for (let i = 0; i < 7; i++) await userEvent.click(add);
    expect(screen.getAllByLabelText('Name')).toHaveLength(8);
    expect(screen.queryByRole('button', { name: '+ Add person' })).toBeNull();
  });

  it('starts the demo', async () => {
    const { onDemo } = renderSetup();
    await userEvent.click(screen.getByRole('button', { name: /Try demo/ }));
    expect(onDemo).toHaveBeenCalled();
  });
});
