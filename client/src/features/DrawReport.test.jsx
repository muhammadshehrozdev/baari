import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it } from 'vitest';
import { drawOrder, sealOf } from '../../../shared/draw.js';
import { I18nProvider } from '../i18n/index.jsx';
import { CheckPage } from '../pages/DrawPages.jsx';
import { DrawReport } from './DrawReport.jsx';

const committeeId = 'c1';
const secret = 'ab'.repeat(32);
const entries = ['Ayesha', 'Bilal', 'Sana'].map((name, i) => ({ memberId: `m${i}`, name, number: i * 11 }));
let record;

beforeAll(async () => {
  record = {
    version: 'baari-draw-v1', committeeId, committeeName: 'Office committee', secret, entries,
    seal: await sealOf({ committeeId, memberIds: ['m0', 'm1', 'm2'], secret }),
    order: await drawOrder({ committeeId, secret, entries }),
  };
});

const show = (element) => render(<I18nProvider><MemoryRouter>{element}</MemoryRouter></I18nProvider>);

describe('the report of a draw', () => {
  it('says that an honest draw checks out', async () => {
    show(<DrawReport record={record} seenSeal={record.seal} />);
    expect(await screen.findByText('This draw checks out')).toBeVisible();
    expect(screen.getAllByText('Passed:')).toHaveLength(4);
  });

  it('says that a changed order does not add up', async () => {
    show(<DrawReport record={{ ...record, order: [...record.order].reverse() }} />);
    expect(await screen.findByText('This draw does not add up')).toBeVisible();
    expect(screen.getAllByText('Failed:')).toHaveLength(1);
  });

  it('notices when the seal is not the one this device saw', async () => {
    show(<DrawReport record={record} seenSeal={'0'.repeat(64)} />);
    expect(await screen.findByText('This draw does not add up')).toBeVisible();
  });
});

describe('the page for checking a saved draw', () => {
  const file = (text) => new File([text], 'office-draw.json', { type: 'application/json' });

  it('reads a downloaded record', async () => {
    show(<CheckPage />);
    await userEvent.upload(screen.getByLabelText('Draw record'), file(JSON.stringify(record)));
    expect(await screen.findByText('This draw checks out')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Office committee' })).toBeVisible();
  });

  it('explains when the file is something else', async () => {
    show(<CheckPage />);
    await userEvent.upload(screen.getByLabelText('Draw record'), file('{"name":"holiday"}'));
    expect(await screen.findByText('This is not a draw record from Baari.')).toBeVisible();
  });
});
