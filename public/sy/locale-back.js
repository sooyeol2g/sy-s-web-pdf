/*
 * SY: "도구 목록으로 돌아가기" 버튼이 언어를 잃지 않게 한다.
 *
 * 원본 BentoPDF 는 이 버튼을 누르면 언어와 상관없이 항상 `/`(영어 홈)로 보낸다.
 * `/ko/...` 같은 언어 페이지에서는 같은 언어의 홈(`/ko`)으로 보내도록,
 * 원본 동작보다 먼저(capture 단계) 클릭을 받아 처리한다.
 * scripts/sy-locale-back.mjs 가 빌드 후 이 파일을 버튼이 있는 페이지에 붙인다.
 */
(function () {
  // 언어 페이지는 주소가 /<언어>/... 이고 <html lang="<언어>"> 를 가진다
  var base = '/';
  var path = window.location.pathname;
  var lang = path.slice(base.length).split('/')[0];
  var pageLang = document.documentElement.getAttribute('lang') || '';
  if (!lang || lang === 'en' || lang.toLowerCase() !== pageLang.toLowerCase()) {
    return;
  }

  document.addEventListener(
    'click',
    function (event) {
      var target = event.target;
      var button =
        target && target.closest ? target.closest('#back-to-tools') : null;
      if (!button) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.href = base + lang;
    },
    true
  );
})();
