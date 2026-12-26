import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { readDrawRecord } from '../../../shared/draw.js';
import { useDrawRecord, useMe } from '../api/hooks.js';
import { Button, Field, Loaded } from '../components/ui.jsx';
import { DrawReport } from '../features/DrawReport.jsx';
import { useI18n } from '../i18n/index.jsx';
import { downloadJson } from '../lib/share.js';
import { rememberedSeal } from '../lib/storage.js';

const fileName = (name) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'committee'}-draw.json`;

export function DrawPage() {
  const { t } = useI18n();
  const { id } = useParams();
  const { data: me } = useMe();
  const query = useDrawRecord(id);
  return (
    <div className="narrow wide">
      <p className="muted"><Link to={`/c/${id}`}>{t('draw.back')}</Link></p>
      <Loaded query={query}>
        {(record) => (
          <>
            <h1>{t('draw.title', { name: record.committeeName })}</h1>
            <DrawReport record={record} seenSeal={rememberedSeal(id, me.id)} />
            <section>
              <h2>{t('draw.keep_title')}</h2>
              <p>{t('draw.keep_text')}</p>
              <Button kind="secondary" onClick={() => downloadJson(fileName(record.committeeName), record)}>{t('draw.download')}</Button>
            </section>
          </>
        )}
      </Loaded>
    </div>
  );
}

// Open to everybody: checks a saved draw record without an account and without sending it anywhere.
export function CheckPage() {
  const { t } = useI18n();
  const [record, setRecord] = useState(null);
  const [failed, setFailed] = useState(false);
  const open = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      setRecord(readDrawRecord(await file.text()));
      setFailed(false);
    } catch {
      setRecord(null);
      setFailed(true);
    }
  };
  return (
    <div className="narrow wide">
      <h1>{t('nav.check')}</h1>
      <p className="lead">{t('check.intro')}</p>
      <Field label={t('check.file')} hint={t('check.file_hint')} error={failed ? t('check.wrong_file') : undefined}>
        {(props) => <input {...props} type="file" accept="application/json,.json" onChange={open} />}
      </Field>
      {record && (
        <>
          {record.committeeName && <h2>{String(record.committeeName)}</h2>}
          <DrawReport record={record} />
        </>
      )}
    </div>
  );
}
