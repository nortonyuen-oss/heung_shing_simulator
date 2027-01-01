"""香城大球場 on a match day: stadium.py's model with the crowd, the players and the banners (crowd.py). python match.py [as stadium.py]"""
import stadium
from stadium import *


def build(look='grey', pose='port'): return stadium.build(look, 'match')


if __name__ == '__main__': stadium.main(build, 'match')
