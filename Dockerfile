# 로컬 미리보기 전용 (배포는 GitHub Pages가 처리)
FROM ruby:3.3
ENV LANG=C.UTF-8
WORKDIR /gems
COPY Gemfile ./
RUN bundle install
ENV BUNDLE_GEMFILE=/gems/Gemfile
WORKDIR /site
