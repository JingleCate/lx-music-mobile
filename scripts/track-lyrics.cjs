// Adapt the pinned LX TrackPlayer fork without shipping a second MediaSession.
// Reapplying is safe. Fail visibly if the upstream source contract changes.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../node_modules/react-native-track-player/android/src/main/java/com/guichaguri/trackplayer/service')
function patch(file, changes) {
  const name = path.join(root, file)
  const original = fs.readFileSync(name, 'utf8')
  let source = original.replace(/\r\n/g, '\n')
  for (const [marker, replacement] of changes) {
    if (source.includes(replacement)) continue
    if (source.split(marker).length !== 2) throw Error('Unexpected TrackPlayer source in '+file+': '+marker)
    source = source.replace(marker, () => replacement)
  }
  if (original.includes('\r\n')) source = source.replace(/\n/g, '\r\n')
  if (source !== original) fs.writeFileSync(name, source)
}
patch('models/TrackMetadata.java', [
  ['public String lyric;', 'public String lyric;\n    public String chengyinId;'],
  ['if (bundle.containsKey("lyric")) {', 'if (bundle.containsKey("musicId")) chengyinId = bundle.getString("musicId");\n      if (bundle.containsKey("lyric")) {'],
])
patch('metadata/MetadataManager.java', [
  ['private MediaMetadataCompat.Builder prevMetadata = null;', `private MediaMetadataCompat.Builder prevMetadata = null;
    private String currentSong, lyricSong, lyricInfo;

    private void applyLyrics(MediaMetadataCompat.Builder target, String id) {
        if (id != null && id.equals(lyricSong) && lyricInfo != null) {
            target.putString("lyricInfo", lyricInfo);
        }
    }`],
  ['public void updateTitles(Bundle data) {', `public void updateTitles(Bundle data) {
      if (data.containsKey("lyricInfo")) {
        lyricSong = data.getString("musicId");
        lyricInfo = data.getString("lyricInfo");
        if (prevMetadata == null) return;
        prevMetadata.putString("lyricInfo", "");
        applyLyrics(prevMetadata, currentSong);
        session.setMetadata(prevMetadata.build());
        return;
      }`],
  ['prevMetadata = metadata;', `currentSong = track.chengyinId;
        applyLyrics(metadata, currentSong);
        prevMetadata = metadata;`],
  ['metadata.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, bitmap);', `applyLyrics(metadata, track.chengyinId);
        metadata.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, bitmap);`],
  ['prevArtResource = resource;', `if (prevMetadata != metadata) return;
                        prevArtResource = resource;`],
])
patch('MusicBinder.java', [
  ['metadata.updateTitles(data);', 'metadata.updateTitles(data);\n      if (data.containsKey("lyricInfo")) return;'],
])
